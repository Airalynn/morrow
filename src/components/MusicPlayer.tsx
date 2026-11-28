import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, Volume2, Youtube } from 'lucide-react';
import { extractYouTubeId } from '../utils/storage';

interface MusicPlayerProps {
  savedUrl: string;
  onSaveUrl: (url: string) => void;
  onToast: (msg: string) => void;
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  savedUrl,
  onSaveUrl,
  onToast,
}) => {
  const [urlInput, setUrlInput] = useState(savedUrl);
  const [videoId, setVideoId] = useState<string | null>(() =>
    savedUrl ? extractYouTubeId(savedUrl) : null
  );
  const [minimized, setMinimized] = useState(true);
  const [volume, setVolume] = useState(50);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setUrlInput(savedUrl);
    if (savedUrl) {
      setVideoId(extractYouTubeId(savedUrl));
    } else {
      setVideoId(null);
    }
  }, [savedUrl]);

  const sendCommand = (func: string, args: unknown[] = []) => {
    if (!iframeRef.current?.contentWindow) {
      onToast('Load a YouTube link first');
      return;
    }
    iframeRef.current.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*'
    );
  };

  const handleSet = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(urlInput.trim());
    if (!id) {
      onToast('Please paste a valid YouTube link');
      return;
    }
    setVideoId(id);
    onSaveUrl(urlInput.trim());
    setMinimized(false);
  };

  return (
    <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 z-[60] w-[min(470px,92vw)]">
      <div className="bg-[#fffaf0] border border-[#f6cfd6] rounded-[28px] px-3 py-2 shadow-lg text-[#4a3a36]">
        <form onSubmit={handleSet} className="flex items-center gap-2">
          <Youtube className="w-4 h-4 text-[#b8415f] shrink-0 ml-1" />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste a YouTube link for background"
            aria-label="Paste a YouTube link for background"
            className="flex-1 min-w-0 bg-transparent text-xs text-[#4a3a36] placeholder:text-[#9a8279] focus:outline-none px-1"
          />
          <button
            type="submit"
            className="px-3.5 py-1 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] text-xs font-extrabold transition-colors cursor-pointer shrink-0"
          >
            Set
          </button>
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            aria-label={minimized ? 'Expand music player' : 'Minimize music player'}
            className="w-7 h-7 rounded-full hover:bg-[#fff0f3] flex items-center justify-center text-[#8c746c] cursor-pointer shrink-0"
          >
            {minimized ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </form>

        {/* Keep iframe mounted when videoId exists so playback stays continuous when minimized */}
        {videoId && (
          <div className={minimized ? 'h-0 overflow-hidden opacity-0 pointer-events-none' : 'mt-2.5'}>
            <iframe
              ref={iframeRef}
              src={`https://www.youtube.com/embed/${videoId}?enablejsapi=1&playsinline=1`}
              allow="encrypted-media"
              title="Background study music"
              className="w-full h-[112px] rounded-2xl border border-[#f6cfd6]"
            />
            <div className="flex items-center gap-2 mt-2 px-1">
              <button
                type="button"
                onClick={() => sendCommand('playVideo')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] text-xs font-bold cursor-pointer"
              >
                <Play className="w-3 h-3" />
                Play
              </button>
              <button
                type="button"
                onClick={() => sendCommand('pauseVideo')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-xs font-bold cursor-pointer"
              >
                <Pause className="w-3 h-3" />
                Pause
              </button>
              <div className="flex items-center gap-1.5 flex-1 ml-1">
                <Volume2 className="w-3.5 h-3.5 text-[#8c746c] shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    sendCommand('setVolume', [v]);
                  }}
                  aria-label="Volume"
                  className="w-full accent-[#7e9a68] cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
