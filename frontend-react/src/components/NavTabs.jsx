import { NavLink } from 'react-router-dom';
import { NAV_LABEL, ROUTES } from '../lib/navigation.js';

// Thanh tab dưới header. NavLink tự gắn class active và aria-current="page" cho tab đang mở.
export default function NavTabs({ items }) {
  return (
    <nav id="appNav" className="app-nav" aria-label={NAV_LABEL}>
      <div className="container-xl">
        <ul className="nav nav-tabs app-nav-tabs flex-nowrap">
          {items.map((item) => (
            <li key={item.path} className="nav-item">
              <NavLink to={item.path} end={item.path === ROUTES.overview} className="nav-link text-nowrap">
                <i className={'bi ' + item.icon} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
