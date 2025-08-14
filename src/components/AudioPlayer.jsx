import {
    useEffect,
    useRef
} from 'react'

const AudioPlayer = ({ audioUrl, mimeType}) => {
    const audioPlayer = useRef(null)

    useEffect(() => {
        if (audioPlayer.current && audioUrl) {
            // 直接设置audio元素的src，而不是source元素
            audioPlayer.current.src = audioUrl;
            audioPlayer.current.load(); // 重新加载音频
            console.log('音频URL已设置:', audioUrl);
        }
    }, [audioUrl])
    return (
        <div className="flex relative z-10 my-4 w-full">
            <audio 
                ref={audioPlayer}
                controls
                className="w-full h-14 rounded-lg bg-white 
                shadow-xl shadow-black/5 ring-1 ring-slate-700/10"
            >
                您的浏览器不支持音频播放。
            </audio>
        </div>
    )
}

export default AudioPlayer