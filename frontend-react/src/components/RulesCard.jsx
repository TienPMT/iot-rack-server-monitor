import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import {
  rulesToForm,
  formToPayload,
  validateRuleForm,
  serverErrorList,
  RULES_LOAD_FAIL_MSG,
  RULES_SAVE_FAIL_MSG,
} from '../lib/rules.js';

const THRESHOLD_INPUTS = [
  { id: 'fan_temp_threshold', label: 'Ngưỡng bật quạt (°C)' },
  { id: 'critical_temp_threshold', label: 'Ngưỡng nhiệt độ nguy hiểm (°C)' },
  { id: 'humidity_alert_threshold', label: 'Ngưỡng cảnh báo độ ẩm (%)' },
];
const SWITCH_INPUTS = [
  { id: 'fan_rule_enabled', label: 'Quy tắc quạt' },
  { id: 'leak_alarm_enabled', label: 'Báo động rò nước' },
  { id: 'humidity_alarm_enabled', label: 'Báo động độ ẩm' },
  { id: 'critical_power_enabled', label: 'Ngắt nguồn khi nguy hiểm' },
];

// msg: null | { kind: 'success'|'danger', text } | { kind: 'danger', list: string[] }
export default function RulesCard({ rules, loaded, loadFailed, onSaved }) {
  const [form, setForm] = useState(() => rulesToForm(rules));
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Tải xong lần đầu: điền form và xoá thông báo lỗi tải.
  useEffect(() => {
    if (!loaded) return;
    setForm(rulesToForm(rules));
    setMsg((m) => (m && m.text === RULES_LOAD_FAIL_MSG ? null : m));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  useEffect(() => {
    if (loadFailed && !loaded) setMsg({ kind: 'danger', text: RULES_LOAD_FAIL_MSG });
  }, [loadFailed, loaded]);

  function setThreshold(id, value) {
    setForm((f) => ({ ...f, thresholds: { ...f.thresholds, [id]: value } }));
  }
  function setSwitch(id, checked) {
    setForm((f) => ({ ...f, switches: { ...f.switches, [id]: checked } }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!loaded) {
      setMsg({ kind: 'danger', text: RULES_LOAD_FAIL_MSG });
      return;
    }
    const values = formToPayload(form);
    const errors = validateRuleForm(values);
    if (errors.length) {
      setMsg({ kind: 'danger', list: errors });
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/api/rules', { method: 'PUT', body: values });
      if (!aliveRef.current) return;
      if (res.status === 200 && res.ok) {
        if (res.data && typeof res.data === 'object') onSaved(res.data);
        setMsg({ kind: 'success', text: 'Đã lưu cấu hình' });
      } else if (res.status === 400) {
        setMsg({ kind: 'danger', list: serverErrorList(res.data, RULES_SAVE_FAIL_MSG) });
      } else if (res.status === 403) {
        setMsg({ kind: 'danger', text: 'Cần quyền Admin' });
      } else {
        setMsg({ kind: 'danger', text: RULES_SAVE_FAIL_MSG });
      }
    } finally {
      if (aliveRef.current) setSaving(false);
    }
  }

  return (
    <div id="rulesCard" className="card mb-3">
      <div className="panel-head">
        <h2 className="panel-title">
          <i className="bi bi-sliders" aria-hidden="true" /> Cấu hình quy tắc
        </h2>
      </div>
      <form id="rulesForm" className="panel-body" noValidate onSubmit={onSubmit}>
        <div className="row g-3 mb-3">
          {THRESHOLD_INPUTS.map((f) => (
            <div className="col-md-4" key={f.id}>
              <label htmlFor={f.id} className="form-label">{f.label}</label>
              <input
                type="number"
                className="form-control"
                id={f.id}
                min="0"
                max="100"
                step="any"
                value={form.thresholds[f.id]}
                onChange={(e) => setThreshold(f.id, e.target.value)}
              />
            </div>
          ))}
        </div>
        <div className="row g-3 mb-3">
          {SWITCH_INPUTS.map((f) => (
            <div className="col-md-3" key={f.id}>
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id={f.id}
                  checked={form.switches[f.id]}
                  onChange={(e) => setSwitch(f.id, e.target.checked)}
                />
                <label className="form-check-label" htmlFor={f.id}>{f.label}</label>
              </div>
            </div>
          ))}
        </div>
        <div className="row g-3 mb-3">
          <div className="col-md-4">
            <label htmlFor="mode" className="form-label">Chế độ</label>
            <select
              className="form-select"
              id="mode"
              value={form.mode}
              onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))}
            >
              <option value="auto">Tự động</option>
              <option value="manual">Thủ công</option>
            </select>
          </div>
        </div>
        <div id="rulesMsg" className={msg ? 'alert alert-' + msg.kind : 'd-none'} role="alert">
          {msg && msg.list ? (
            <ul className="mb-0">
              {msg.list.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          ) : (
            msg && msg.text
          )}
        </div>
        <button type="submit" id="saveRules" className="btn btn-primary" disabled={!loaded || saving}>
          Lưu cấu hình
        </button>
      </form>
    </div>
  );
}
