import { set, useStore } from '../store';
import { Panel } from './Panel';

// Foot length for each UK size. A demo chart: a real shoe would need its own.
const CHART = [[6, 7, 39, 24.5], [7, 8, 41, 25.5], [8, 9, 42, 26.5], [9, 10, 43, 27.5], [10, 11, 44.5, 28.5], [11, 12, 46, 29.5]];

export function SizeGuide() {
  const { panel, size } = useStore();
  return (
    <Panel open={panel === 'sizes'} label="Size guide" className="card">
      <h2>Which size am I?</h2>
      <p>Stand on a sheet of paper. Mark your heel and your longest toe. Measure between the marks, and pick the row that is just longer.</p>
      <table>
        <thead>
          <tr><th scope="col">UK</th><th scope="col">US</th><th scope="col">EU</th><th scope="col">Foot</th><th><span className="sr">Choose</span></th></tr>
        </thead>
        <tbody>
          {CHART.map(([uk, us, eu, cm]) => (
            <tr key={uk} className={size === uk ? 'mine' : ''}>
              <th scope="row">{uk}</th><td>{us}</td><td>{eu}</td><td>{cm} cm</td>
              <td><button className="text-button" onClick={() => set({ size: uk, panel: null })} aria-label={`Choose UK ${uk}`}>{size === uk ? 'Chosen' : 'Choose'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
