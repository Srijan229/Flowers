import { useState } from 'react';
import LandingScreen from './components/LandingScreen';
import ARFlowerScene from './components/ARFlowerScene';

function App() {
  const [started, setStarted] = useState(false);

  return (
    <div className="app-shell">
      {started ? (
        <ARFlowerScene />
      ) : (
        <LandingScreen onStart={() => setStarted(true)} />
      )}
    </div>
  );
}

export default App;
