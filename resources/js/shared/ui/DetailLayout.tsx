import React, { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface DetailTab {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number;
}

export interface DetailHeaderConfig {
  breadcrumbs?: BreadcrumbItem[];
  title?: ReactNode;
  idBadge?: ReactNode;
  statusBadge?: ReactNode;
  slaBadge?: ReactNode;
  actions?: ReactNode;
  description?: ReactNode;
}

export interface DetailLayoutProps {
  header?: ReactNode | DetailHeaderConfig;
  title?: string;
  description?: string;
  breadcrumb?: BreadcrumbItem[];
  breadcrumbs?: BreadcrumbItem[];
  badges?: ReactNode;
  actions?: ReactNode;
  summaryCards?: ReactNode;
  tabs?: DetailTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  children: ReactNode;
  sidebar?: ReactNode;
  className?: string;
}

export const DetailLayout: React.FC<DetailLayoutProps> = ({
  header,
  title,
  description,
  breadcrumb,
  breadcrumbs,
  badges,
  actions,
  summaryCards,
  tabs,
  activeTab,
  onTabChange,
  children,
  sidebar,
  className = '',
}) => {
  const renderHeader = () => {
    if (React.isValidElement(header)) {
      return header;
    }

    // If header is an object or top-level props are provided
    const isHeaderObject = typeof header === 'object' && header !== null && !React.isValidElement(header);
    const config: DetailHeaderConfig = isHeaderObject
      ? (header as DetailHeaderConfig)
      : {
          title,
          description,
          breadcrumbs: breadcrumbs || breadcrumb,
          actions,
          statusBadge: badges,
        };

    const bCrumbs = config.breadcrumbs || breadcrumbs || breadcrumb;

    if (!config.title && !bCrumbs && !config.actions && !config.description) {
      return null;
    }

    return (
      <div className="space-y-3 mb-6">
        {bCrumbs && bCrumbs.length > 0 && (
          <nav className="flex items-center space-x-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
            {bCrumbs.map((item, idx) => {
              const isLast = idx === bCrumbs.length - 1;
              return (
                <React.Fragment key={idx}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />}
                  {isLast || (!item.href && !item.onClick) ? (
                    <span className={isLast ? 'font-medium text-foreground' : 'text-muted-foreground'}>
                      {item.label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="hover:text-foreground transition-colors hover:underline focus:outline-none"
                    >
                      {item.label}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              {config.title && (
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  {config.title}
                </h1>
              )}
              {config.idBadge && (
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                  {config.idBadge}
                </span>
              )}
              {config.statusBadge}
              {config.slaBadge}
            </div>
            {config.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {config.description}
              </p>
            )}
          </div>

          {config.actions && (
            <div className="flex items-center flex-wrap gap-2 sm:self-center shrink-0">
              {config.actions}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderedHeader = renderHeader();

  return (
    <div className={`space-y-6 ${className}`}>
      {renderedHeader && <div>{renderedHeader}</div>}

      {summaryCards && <div>{summaryCards}</div>}

      {/* Main Grid: Content + Optional Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className={sidebar ? 'lg:col-span-3 space-y-6' : 'lg:col-span-4 space-y-6'}>
          {/* Tabs bar */}
          {tabs && tabs.length > 0 && (
            <div className="border-b border-border">
              <nav className="flex space-x-2 sm:space-x-4 overflow-x-auto no-scrollbar" aria-label="Tabs">
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onTabChange?.(tab.id)}
                      className={`inline-flex items-center py-3 px-2 sm:px-3 border-b-2 text-sm font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'border-primary text-primary'
                          : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                      }`}
                    >
                      {Icon && <Icon className="w-4 h-4 mr-2" />}
                      <span>{tab.label}</span>
                      {typeof tab.count === 'number' && (
                        <span
                          className={`ml-2 px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isActive
                              ? 'bg-primary/10 text-primary'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {/* Active Tab Content */}
          <div className="space-y-6">{children}</div>
        </div>

        {/* Sidebar panel */}
        {sidebar && (
          <div className="lg:col-span-1 space-y-6">
            {sidebar}
          </div>
        )}
      </div>
    </div>
  );
};

export default DetailLayout;
