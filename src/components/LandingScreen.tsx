type LandingScreenProps = {
  onStart: () => void;
};

function LandingScreen({ onStart }: LandingScreenProps) {
  return (
    <main className="landing-screen">
      <div className="landing-glow landing-glow-left" />
      <div className="landing-glow landing-glow-right" />
      <section className="landing-card">
        <p className="landing-kicker">A little live flower, just for you</p>
        <h1>I didn't want to just give you flowers...</h1>
        <p className="landing-copy">
          I wanted to make one that grows only when your hands are here.
        </p>
        <button className="romantic-button" type="button" onClick={onStart}>
          Grow one with me
        </button>
      </section>
    </main>
  );
}

export default LandingScreen;
