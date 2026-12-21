import { Link } from 'react-router-dom'

export default function GraphiquesLink({ onClick }) {
  return (
    <Link
      className="day-charts flex items-center gap-1.5 text-blue-700 hover:underline"
      title="Ouvrir Graphiques"
      state={{ fromLibrary: true }}
      to="/graphiques"
      onClick={onClick}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M2 2v16h16M6 14V9m5 5V3m5 11V6" />
      </svg>
      Les 4 quadrants de Max
    </Link>
  )
}
