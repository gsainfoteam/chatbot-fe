import { NavLink } from "react-router-dom";

import { navItems, type NavItem } from "./navigation";

function DocsNavigationItems({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => (
        <li key={item.title}>
          {item.children ? (
            <>
              <p className="px-3 pt-3 pb-1.5 text-xs font-semibold text-chat-muted">
                {item.title}
              </p>
              <div className="ml-3 border-l border-chat-border pl-2">
                <DocsNavigationItems
                  items={item.children}
                  onNavigate={onNavigate}
                />
              </div>
            </>
          ) : (
            <NavLink
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) =>
                `block rounded-chat-md px-3 py-2 text-xs transition-colors ${isActive ? "font-semibold text-chat-brand-strong bg-red-50" : "text-chat-subtle hover:bg-chat-hover hover:text-chat-ink"}`
              }
            >
              {item.title}
            </NavLink>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function DocsSidebar({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  return (
    <div aria-label="개발 문서 항목" className="py-1">
      <DocsNavigationItems items={navItems} onNavigate={onNavigate} />
    </div>
  );
}
