import { useEffect, useMemo, useState } from 'react';
import FlowerOverlayCanvas from './FlowerOverlayCanvas';
import { useHandTracking } from '../hooks/useHandTracking';

function ARFlowerScene() {
  const {
    videoRef,
    hands,
    grow,
    bloom,
    error,
    debugText,
    isFallbackMode,
    hasTwoHands,
    isReady,
    canSwitchCamera,
    cameraLabel,
    resetTracking,
    switchCamera,
  } = useHandTracking();
  const [showDebug, setShowDebug] = useState(true);
  const [showFinalMessage, setShowFinalMessage] = useState(false);

  useEffect(() => {
    let timeoutId: number | undefined;

    if (grow > 0.85 && bloom > 0.85) {
      timeoutId = window.setTimeout(() => {
        setShowFinalMessage(true);
      }, 2000);
    } else {
      setShowFinalMessage(false);
    }

    return () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [bloom, grow]);

  const instructionText = useMemo(() => {
    if (hasTwoHands) {
      return 'Left hand increases the size | Right hand blooms the flowers';
    }

    if (isFallbackMode) {
      return 'Bring in the second hand for separate grow and bloom control';
    }

    return 'Bring both hands into frame to control the bouquet';
  }, [hasTwoHands, isFallbackMode]);

  return (
    <main className="ar-scene">
      <video ref={videoRef} className="camera-background" muted playsInline />
      <div className="camera-wash" />

      <header className="hud-panel top-left">
        <p className="hud-kicker">Grow One With Me</p>
        <p className="instruction-copy">{instructionText}</p>
      </header>

      <aside className="hud-panel top-right">
        <p className="camera-label">{cameraLabel}</p>
        <div className="control-row">
          <button className="ghost-button" type="button" onClick={resetTracking}>
            Reset
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={() => setShowDebug((value) => !value)}
          >
            {showDebug ? 'Hide Debug' : 'Toggle Debug'}
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={() => void switchCamera()}
            disabled={!canSwitchCamera}
          >
            Switch Camera
          </button>
        </div>
      </aside>

      <FlowerOverlayCanvas
        hands={hands}
        grow={grow}
        bloom={bloom}
        showDebug={showDebug}
        showFinalMessage={showFinalMessage}
      />

      <footer className="hud-panel bottom-left">
        <p className="status-line">
          {isReady
            ? error || debugText || 'Tracking ready'
            : error || 'Starting camera and hand tracking...'}
        </p>
      </footer>
    </main>
  );
}

export default ARFlowerScene;
