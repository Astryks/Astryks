import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { WebView, WebViewMessageEvent } from "react-native-webview";

export type BunnyPlayerHandle = {
  play: () => void;
  pause: () => void;
  // Jump forward/back relative to the current position (seconds; negative rewinds).
  seekBy: (deltaSeconds: number) => void;
};

type Props = {
  embedUrl: string;
  onReady?: () => void;
  onTime?: (seconds: number, duration: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
  // Resume position (seconds) applied once when the player is ready — used when the same lesson is
  // moved between the inline panel and theatre mode.
  startAt?: number;
};

// Bunny's embed player is remote-controlled with the Player.js library (hosted by Bunny — see
// docs: stream/player/javascript). The embed is loaded as an <iframe> inside a tiny wrapper page
// whose baseUrl is astryks.com, so the iframe's Referer is our own domain and Bunny's "allowed
// domains" hotlink protection accepts it. Events flow out through ReactNativeWebView.postMessage;
// commands flow in through window.__cmd (see injectJavaScript below). The player's own control bar
// (fullscreen, speed, seek bar) is untouched — our rewind/forward/next buttons sit around it.
function buildHtml(embedUrl: string, startAt: number): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%}</style></head><body>
<script src="https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js"></script>
<script>
(function () {
  function send(o) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  var frame = document.createElement('iframe');
  frame.setAttribute('allow', 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen');
  frame.setAttribute('allowfullscreen', 'true');
  frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  frame.src = ${JSON.stringify(embedUrl)};
  document.body.appendChild(frame);
  var player = null, ready = false, now = 0;
  window.__cmd = function (c) {
    if (!player || !ready) return;
    if (c.cmd === 'play') player.play();
    else if (c.cmd === 'pause') player.pause();
    else if (c.cmd === 'seek') player.setCurrentTime(Math.max(0, now + c.delta));
  };
  try {
    player = new playerjs.Player(frame);
    player.on('ready', function () {
      ready = true; send({ type: 'ready' });
      if (${Math.max(0, Math.floor(startAt))} > 0) { player.setCurrentTime(${Math.max(0, Math.floor(startAt))}); player.play(); }
      player.on('timeupdate', function (d) { now = d.seconds; send({ type: 'time', seconds: d.seconds, duration: d.duration }); });
      player.on('play', function () { send({ type: 'state', playing: true }); });
      player.on('pause', function () { send({ type: 'state', playing: false }); });
      player.on('ended', function () { send({ type: 'ended' }); });
    });
    player.on('error', function (e) { send({ type: 'error', message: JSON.stringify(e) }); });
  } catch (e) { send({ type: 'error', message: String(e) }); }
})();
</script></body></html>`;
}

const BunnyPlayer = forwardRef<BunnyPlayerHandle, Props>(function BunnyPlayer(
  { embedUrl, onReady, onTime, onPlayingChange, onEnded, onError, startAt = 0 },
  ref
) {
  const webRef = useRef<WebView>(null);
  // startAt is read once at mount on purpose (a later change must not reload the player).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => buildHtml(embedUrl, startAt), [embedUrl]);

  function cmd(payload: object) {
    webRef.current?.injectJavaScript(`window.__cmd && window.__cmd(${JSON.stringify(payload)}); true;`);
  }

  useImperativeHandle(ref, () => ({
    play: () => cmd({ cmd: "play" }),
    pause: () => cmd({ cmd: "pause" }),
    seekBy: (delta: number) => cmd({ cmd: "seek", delta }),
  }));

  function handleMessage(e: WebViewMessageEvent) {
    let msg: any;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === "ready") onReady?.();
    else if (msg.type === "time") onTime?.(msg.seconds ?? 0, msg.duration ?? 0);
    else if (msg.type === "state") onPlayingChange?.(!!msg.playing);
    else if (msg.type === "ended") onEnded?.();
    else if (msg.type === "error") onError?.(msg.message ?? "Player error");
  }

  return (
    <WebView
      ref={webRef}
      source={{ html, baseUrl: "https://astryks.com" }}
      originWhitelist={["*"]}
      style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" }}
      allowsFullscreenVideo
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      javaScriptEnabled
      onMessage={handleMessage}
      scrollEnabled={false}
    />
  );
});

export default BunnyPlayer;
