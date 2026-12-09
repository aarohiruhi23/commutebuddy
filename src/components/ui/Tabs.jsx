export default function Tabs({ tabs = [], activeTab, onChange, className = '' }) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[#120F1C] border border-[rgba(168,85,247,0.2)] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(tab.id)}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer inline-flex items-center gap-2 ${
              isActive
                ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] shadow-sm'
                : 'text-[#F5F0FF]/75 hover:text-[#F5F0FF] hover:bg-[#1A1527]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
