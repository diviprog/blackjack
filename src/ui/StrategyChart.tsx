import { useEffect, useRef } from 'react';
import { strategyChart, type ChartCode } from '../game/strategy';

const DEALER = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
const CHART = strategyChart();
const CODE_TEXT: Record<ChartCode, string> = { H: 'H', S: 'S', P: 'P', D: 'D', d: 'Ds' };
const CODE_CLASS: Record<ChartCode, string> = {
  H: 'hit',
  S: 'stand',
  P: 'split',
  D: 'double',
  d: 'double-stand',
};

/** The basic strategy chart, shown over the table. */
export default function StrategyChart({ onClose }: { onClose(): void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => closeButton.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="chart-veil">
      <div className="chart" role="dialog" aria-modal="true" aria-labelledby="chart-title">
        <header>
          <h2 id="chart-title">Basic strategy</h2>
          <button className="primary" ref={closeButton} onClick={onClose}>
            Close
          </button>
        </header>
        <p className="chart-key">
          H hit · S stand · P split · D double, or hit if you can't · Ds double, or stand if you
          can't. Columns are the dealer's card.
        </p>
        <div className="chart-sections">
          {CHART.map((section) => (
            <table key={section.title}>
              <thead>
                <tr>
                  <th scope="col">{section.title}</th>
                  {DEALER.map((rank) => (
                    <th key={rank} scope="col">
                      {rank}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    {row.codes.map((code, i) => (
                      <td key={i} className={CODE_CLASS[code]}>
                        {CODE_TEXT[code]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      </div>
    </div>
  );
}
