import React from 'react';
import { ClipboardPlus, Download, Trash2 } from 'lucide-react';
import { buildObservationsCSV, useStudioStore } from '../store/useStudioStore';

export const ObservationTableBar: React.FC = () => {
  const observations = useStudioStore((s) => s.observations);
  const recordObservation = useStudioStore((s) => s.recordObservation);
  const removeObservation = useStudioStore((s) => s.removeObservation);
  const clearObservations = useStudioStore((s) => s.clearObservations);

  const handleExportCSV = () => {
    if (observations.length === 0) return;
    const csv = buildObservationsCSV(observations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '03_tir_observations.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="observation-bar" aria-label="Laboratory observation log">
      <div className="observation-header">
        <div className="observation-title">
          <span>Atelier Observation Log</span>
          <span className="tier-tag g12 mono">{observations.length} entries</span>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn-primary"
            onClick={recordObservation}
          >
            <ClipboardPlus size={14} aria-hidden="true" />
            Log Current Reading
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleExportCSV}
            disabled={observations.length === 0}
            style={{ opacity: observations.length === 0 ? 0.55 : 1 }}
          >
            <Download size={14} aria-hidden="true" />
            Export CSV
          </button>
          {observations.length > 0 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={clearObservations}
              aria-label="Clear all logged observations"
            >
              <Trash2 size={14} aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {observations.length === 0 ? (
        <div className="observation-empty">
          No readings recorded yet. Sweep the laser to a critical threshold, prism alignment, or
          fibre acceptance angle and click <strong>Log Current Reading</strong> to build your
          exportable lab table.
        </div>
      ) : (
        <div className="observation-table-wrap">
          <table className="observation-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Apparatus</th>
                <th>n₁ / n_core</th>
                <th>n₂ / n_clad</th>
                <th>Input</th>
                <th>Output</th>
                <th>θc / NA</th>
                <th>Outcome</th>
                <th aria-label="Remove row" />
              </tr>
            </thead>
            <tbody>
              {observations.map((row) => (
                <tr key={row.id}>
                  <td className="mono">{row.timestamp}</td>
                  <td>{row.summary}</td>
                  <td className="mono">{row.nPrimary}</td>
                  <td className="mono">{row.nSecondary}</td>
                  <td className="mono">{row.angleInputDeg}</td>
                  <td className="mono">{row.angleOutputDeg}</td>
                  <td className="mono">{row.criticalOrNADeg}</td>
                  <td className="mono">{row.outcome}</td>
                  <td>
                    <button
                      type="button"
                      className="preset-chip"
                      onClick={() => removeObservation(row.id)}
                      aria-label={`Delete observation from ${row.timestamp}`}
                      style={{ padding: '2px 7px' }}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
