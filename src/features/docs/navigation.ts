export interface NavItem {
  title: string;
  path: string;
  children?: NavItem[];
}

export const navItems: NavItem[] = [
  {
    title: "Quick Start",
    path: "/docs/quick-start",
  },
  {
    title: "Installation",
    path: "/docs/installation",
  },
  {
    title: "React 연동",
    path: "/docs/react",
  },
  {
    title: "Flutter",
    path: "/docs/flutter/quick-start",
    children: [
      {
        title: "시작하기",
        path: "/docs/flutter/quick-start",
      },
      {
        title: "API & 설정",
        path: "/docs/flutter/api",
      },
    ],
  },
  {
    title: "API Reference",
    path: "/docs/api/javascript",
    children: [
      {
        title: "JavaScript API",
        path: "/docs/api/javascript",
      },
    ],
  },
  {
    title: "Customization",
    path: "/docs/customization",
  },
  {
    title: "Examples",
    path: "/docs/examples",
  },
  {
    title: "Advanced",
    path: "/docs/advanced",
  },
  {
    title: "Security",
    path: "/docs/security",
  },
  {
    title: "FAQ",
    path: "/docs/faq",
  },
];
