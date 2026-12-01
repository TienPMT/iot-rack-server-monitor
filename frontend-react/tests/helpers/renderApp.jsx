import React from 'react';
import { render } from '@testing-library/react';
import App from '../../src/App.jsx';

export function renderApp({ storage = {}, hash = '#/' } = {}) {
  for (const [k, v] of Object.entries(storage)) window.localStorage.setItem(k, v);
  window.location.hash = hash;
  return render(<App />);
}
