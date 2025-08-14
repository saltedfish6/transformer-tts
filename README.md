# React Transformer TextToSpeech
- transformer
    transformer.js JS AI 机器学习库
    来自于huggingface, 也是transformer的作者开源的
    
    https://github.com/huggingface/transformers
    https://huggingface.co/
    将模型下载到浏览器端，JS 开发者的智能战场未来

    pnpm i @xenova/transformers

- 项目的亮点
    - 使用 tailwindcss 原子css 几乎不需要写css了  
        类名文档语义很好，特别适合AI 生成
        高效解决适配
    - 使用transformer.js 的 端模型
    - webworker nlp 任务
        1.延迟加载大模型
        2.在现实组件后实例化 性能好
        3.卸载时移除事件
    - 封装组件


- 项目的难点
    - 单例模式封装 MyTextToSpeechPipeline
    - getInstance 只实例化一次
    - 懒执行
    - Promise.all + nlp 流程的理解（tokenizer、model、vocoder）

- audio标签的url <- Object.createObjectURL(blob)<-二进制数据我<-ttsModel 生成 <-
input_ids(tokenizer 分词) +speaking_embeddings + Vocoder(何处去)
Object.createObjectURL 是一个用于创建一个唯一 URL，该 URL 可以引用由浏览器内部生成的对象（如 Blob 或 File 对象）的方法，常用于在网页中显示本地文件内容，如图片预览。
