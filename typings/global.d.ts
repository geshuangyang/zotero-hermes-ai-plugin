declare const _globalThis: {
  [key: string]: any;
  Zotero: _ZoteroTypes.Zotero & {
    ItemPaneManager: {
      registerSection: (options: Record<string, unknown>) => string | false;
      unregisterSection: (key: string) => void;
    };
  };
  ZoteroPane: _ZoteroTypes.ZoteroPane;
  ztoolkit: ZToolkit;
  addon: typeof addon;
  document: Document;
  window: Window;
};

declare type ZToolkit = ReturnType<
  typeof import("../src/utils/ztoolkit").createZToolkit
>;

declare const ztoolkit: ZToolkit;
declare const rootURI: string;
declare const addon: import("../src/addon").default;
declare const __env__: "production" | "development";

// Mozilla/Firefox globals available in Zotero plugin sandbox
declare const IOUtils: any;
declare const PathUtils: any;
declare const Services: any;
declare const Cc: any;
declare const Ci: any;
declare const Cu: any;
declare const ChromeUtils: any;
declare const Components: any;
declare type nsIFile = any;
declare type nsIProperties = any;
