import { Braces, Database, FileCode2, Layers, Workflow } from 'lucide-react';
export function Diagram() {
  return (
    <svg className="diagram" viewBox="0 0 460 270" aria-hidden="true">
      <defs>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#af93fe" opacity=".28" />
        </pattern>
      </defs>
      <rect width="460" height="270" fill="url(#dots)" />
      {[72, 104, 142].map((r) => (
        <circle key={r} cx="220" cy="135" r={r} stroke="#b19aff" strokeOpacity=".14" fill="none" />
      ))}
      <g stroke="#9774fb" strokeWidth="1.6" fill="none">
        <path d="M-10 80H70C148 80 130 135 220 135S305 60 374 60H470M0 210H106C170 210 145 135 220 135S296 205 366 205H470" />
        <path d="M220 0V270" strokeDasharray="4 6" opacity=".55" />
      </g>
      {(
        [
          [70, 80, FileCode2],
          [106, 210, Braces],
          [374, 60, Layers],
          [366, 205, Database],
          [220, 135, Workflow],
        ] as const
      ).map(([x, y, Icon], i) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ') scale(' + (i === 4 ? 1.5 : 1) + ')'}>
          <rect
            x="-24"
            y="-24"
            width="48"
            height="48"
            rx="13"
            fill={i === 4 ? '#7745e5' : '#231e39'}
            stroke={i === 4 ? '#c7b1ff' : '#645090'}
          />
          <Icon x="-12" y="-12" color={i === 4 ? 'white' : '#c3b0ff'} />
        </g>
      ))}
    </svg>
  );
}
