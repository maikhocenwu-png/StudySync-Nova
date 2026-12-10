import { useState } from 'react';
import { usePageTitle } from '../usePageTitle';
import { DEFAULT_SETTINGS, applySettings, loadSettings, saveSettings } from '../settings';

const GROUPS = [
  { key: 'textSize', label: 'Text size', options: [['small', 'Small'], ['medium', 'Default'], ['large', 'Large'], ['xlarge', 'Extra large']] },
  { key: 'spacing', label: 'Line spacing', options: [['normal', 'Normal'], ['roomy', 'Roomy']] },
  { key: 'font', label: 'Font', options: [['readable', 'Easy to read'], ['system', 'Your device font']] },
  { key: 'theme', label: 'Color theme', options: [['light', 'Light'], ['dark', 'Dark']] }
];

export default function Settings() {
  usePageTitle('Settings');
  const [settings, setSettings] = useState(loadSettings);

  function change(key, value) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    applySettings(next);
    saveSettings(next);
  }

  function reset() {
    setSettings({ ...DEFAULT_SETTINGS });
    applySettings(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
  }

  return (
    <div className="page-narrow">
      <h1 className="page-title"><span>Settings</span></h1>
      <p className="lead">Change how StudySync Nova looks. Changes apply right away and are saved on this device.</p>

      <div className="panel">
        {GROUPS.map((g) => (
          <fieldset key={g.key} className="setting">
            <legend>{g.label}</legend>
            <div className="choices">
              {g.options.map(([value, label]) => (
                <label key={value} className={settings[g.key] === value ? 'chip is-on' : 'chip'}>
                  <input type="radio" name={g.key} value={value}
                         checked={settings[g.key] === value} onChange={() => change(g.key, value)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <button className="btn btn-quiet" onClick={reset}>Reset to defaults</button>
      </div>

      <section className="panel" aria-labelledby="preview-heading">
        <h2 id="preview-heading">Preview</h2>
        <p>
          A stack stores items in last-in, first-out order. Pushing adds an item to the top, and popping
          removes the item that was added most recently.
        </p>
      </section>
    </div>
  );
}
