import {
    env, // 配置AI模型运行环境
    Tensor, // AI 模型处理数据的基本单位
    AutoTokenizer, // AI 自行分词器
    SpeechT5ForTextToSpeech, // 文本转语音模型 语音的特征
    SpeechT5HifiGan // 语音合成模型 和音色合成
} from '@xenova/transformers'
import { encodeWAV } from './utils.js'
// huggingFace 开源的大模型社区 
// 禁用本地大模型，去请求远程的 tts模型
env.allowLocalModels = false;
// transformer.js  文本-》语音 tts
// 单例模式 核心难点
// 多次执行tts ai 业务，但是只会实例化一次
// 他的实例化开销太大了，也没有必要 
class MyTextToSpeechPipeline {
    // AI 语音模型的数据源地址， 用于下载不通说话人的声音特征向量
    // 每个字，每个词
    static BASE_URL = 'https://huggingface.co/datasets/Xenova/cmu-arctic-xvectors-extracted/resolve/main/';
    // 文本-》 speecht5_tts 语音特征
    static model_id = 'Xenova/speecht5_tts'
    // 语音特征 -> speecht5_hifigan -> 特有的角色音频文件
    static vocoder_id = 'Xenova/speecht5_hifigan' 
    // 分词器实例
    static tokenizer_instance = null;
    // 模型实例
    static model_instance = null;
    // 合成实例
    static vocoder_instance = null;
    static async getInstance(progress_callback=null) {
        // 分词器实例化
        if (this.tokenizer_instance === null) {
            // 之前处理过的大模型，被预训练过的
            this.tokenizer = AutoTokenizer.from_pretrained(this.model_id, {
                progress_callback
            })
            // console.log(this.tokenizer , '/////////////////');
        }

        if (this.model_instance === null) {
            // 模型下载
            this.model_instance = SpeechT5ForTextToSpeech.from_pretrained(
                this.model_id,
                {
                    dtype: 'fp32',
                    progress_callback
                }
            )
        }

        if (this.vocoder_instance === null) {
            this.vocoder_instance = SpeechT5HifiGan.from_pretrained(
                this.vocoder_id,
                {
                    dtype: 'fp32',
                    progress_callback
                }
            )
        }

        return  new Promise (async (resolve, reject) => {
            const result = await Promise.all([
                this.tokenizer,
                this.model_instance,
                this.vocoder_instance
            ])
            self.postMessage({
                status: 'ready'
            });
            resolve(result);
        })
    }
    static async getSpeakerEmbeddings(speaker_id) {
        const speaker_embeddings_url = `${this.BASE_URL}${speaker_id}.bin`
        console.log('正在下载音色特征向量:', speaker_embeddings_url)
        // 张量
        // 下载文件 .bin
        // 转换数据 将二进制数据转换为Float32Array
        // 创建一个张量，构建1*512 维度的特征向量
        const speaker_embeddings = new Tensor(
            'float32',
            new Float32Array(await (await fetch(speaker_embeddings_url)).arrayBuffer()),
            [1, 512]
            
        )

        return speaker_embeddings
        // try {
        //     // 从网络下载音色特征向量文件
        //     const response = await fetch(speaker_embeddings_url)
        //     if (!response.ok) {
        //         throw new Error(`下载失败: ${response.status} ${response.statusText}`)
        //     }
            
        //     // 获取二进制数据
        //     const arrayBuffer = await response.arrayBuffer()
            
        //     // 将 ArrayBuffer 转换为 Float32Array（音色特征向量通常是浮点数数组）
        //     const speaker_embeddings = new Float32Array(arrayBuffer)
            
        //     console.log(`音色 ${speaker_id} 特征向量下载完成，维度:`, speaker_embeddings.length)
        //     return speaker_embeddings
            
        // } catch (error) {
        //     console.error(`下载音色特征向量失败 (${speaker_id}):`, error)
        //     throw error
        // }
    }
}
// es6 新增的数据结构 HashMap 先简单想象成JSON对象
const speaker_embeddings_cache=new Map()
self.onmessage = async (e) => {
    // console.log(e)
    // ai pipeline 派发一个nlp任务
    // 懒加载 llm 初始化和加载放到第一次任务调用之时
    // 解构三个实例
    const [tokenizer, model, vocoder] = await MyTextToSpeechPipeline.getInstance(x => {
        self.postMessage(x)
    })

    const {
        input_ids
    }=tokenizer(e.data.text)
    // token 将是LLM 的输入
    // 将原始的输入，分词为一个一个word(字)，对应的数字编码
    // 向量的相似度、维度 万事万物
    // prompt -> token ->LLM(函数)->outputs
    // 基于model 生成的声音特征
    // embeddings 向量计算
    let speaker_embeddings = speaker_embeddings_cache.get(e.data.speaker_id)
    if (speaker_embeddings === undefined) {
        // 从网络上下载某个音色的特征向量
        speaker_embeddings = await MyTextToSpeechPipeline.getSpeakerEmbeddings(e.data.speaker_id)
        // 将下载的特征向量存入缓存
        speaker_embeddings_cache.set(e.data.speaker_id, speaker_embeddings)
    }
    // console.log('speaker_embeddings_cache',speaker_embeddings_cache)
    // 先查看 model.generate_speech 的实际返回值结构
    const result = await model.generate_speech(
        input_ids,//分词数组
        speaker_embeddings, //512 维的向量
        { 
            vocoder //合成器
        }

    )
    console.log('generate_speech 返回值:', result)
    console.log('返回值的属性:', Object.keys(result || {}))
    
    // 尝试不同的可能属性名
    const waveForm = result?.waveform || result?.audio || result?.data || result
    console.log('waveForm',waveForm)
    
    if (waveForm) {
        // waveForm 是一个 Tensor 对象，需要访问其 data 属性
        const audioData = waveForm.data || waveForm
        console.log('音频数据类型:', typeof audioData, '长度:', audioData.length)
        
        if (audioData && audioData.length > 0) {
            const wav = encodeWAV(audioData)
            console.log('生成WAV音频数据成功，大小:', wav.byteLength, 'bytes')
            self.postMessage({
                status:'complete',
                output: new Blob([wav], {
                    type: 'audio/wav'
                })
            })
        } else {
            console.error('音频数据为空或无效:', audioData)
            self.postMessage({
                status:'error',
                message: '语音生成失败：音频数据为空'
            })
        }
    } else {
        console.error('无法获取waveForm:', waveForm)
        self.postMessage({
            status:'error',
            message: '语音生成失败：无法获取waveForm'
        })
    }

    // console.log(e.data.text,input_ids,'????')
    
}