export default function TimeSlider({ departure, onChange, label }) {
  const minutesFromNow = Math.round((departure.getTime() - Date.now()) / 60000);

  const handleChange = (event) => {
    const minutes = Number(event.target.value);
    const next = new Date(Date.now() + minutes * 60000);
    onChange(next);
  };

  return (
    <div className="time-slider">
      <label>
        {label}: {departure.toLocaleString()}
      </label>
      <input
        type="range"
        min={0}
        max={120}
        value={minutesFromNow}
        onChange={handleChange}
      />
      <div className="slider-labels">
        <span>Now</span>
        <span>+2 hours</span>
      </div>
    </div>
  );
}
