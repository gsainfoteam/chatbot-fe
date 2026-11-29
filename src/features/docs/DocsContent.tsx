import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import DocsTOC from "./DocsTOC";
import QuickStart from "./contents/QuickStart";
import Installation from "./contents/Installation";
import ReactIntegration from "./contents/ReactIntegration";
import FlutterQuickStart from "./contents/FlutterQuickStart";
import FlutterAPI from "./contents/FlutterAPI";
import JavaScriptAPI from "./contents/JavaScriptAPI";
import Customization from "./contents/Customization";
import Examples from "./contents/Examples";
import Advanced from "./contents/Advanced";
import Security from "./contents/Security";
import FAQ from "./contents/FAQ";

export default function DocsContent() {
  const location = useLocation();

  return (
    <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <main className="min-w-0 flex-1" data-docs-content>
        <Routes>
          <Route path="quick-start" element={<QuickStart />} />
          <Route path="installation" element={<Installation />} />
          <Route path="react" element={<ReactIntegration />} />
          <Route path="flutter/quick-start" element={<FlutterQuickStart />} />
          <Route path="flutter/api" element={<FlutterAPI />} />
          <Route path="api/javascript" element={<JavaScriptAPI />} />
          <Route path="customization" element={<Customization />} />
          <Route path="examples" element={<Examples />} />
          <Route path="advanced" element={<Advanced />} />
          <Route path="security" element={<Security />} />
          <Route path="faq" element={<FAQ />} />
          <Route path="" element={<Navigate to="quick-start" replace />} />
          <Route path="*" element={<Navigate to="quick-start" replace />} />
        </Routes>
      </main>
      <DocsTOC key={location.pathname} />
    </div>
  );
}
