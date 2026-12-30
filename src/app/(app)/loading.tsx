export default function Loading() {
  return (
    <div className="stack" aria-busy="true">
      <div className="skel" style={{ height: 40, maxWidth: 280 }} />
      <div className="skel" style={{ height: 240 }} />
    </div>
  );
}
