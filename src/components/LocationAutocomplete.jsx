import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, MapPin } from 'lucide-react';
import { searchLocations } from '../services/geocodingService';
import { getCachedStops } from '../services/transitProvider';

export default function LocationAutocomplete({
  id,
  label,
  value,
  onChangeLocation,
  placeholder,
  icon: Icon = MapPin,
  iconColorClass = 'text-blue-600 dark:text-blue-400',
  rightAction = null,
}) {
  const [inputText, setInputText] = useState(value?.name || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const wrapperRef = useRef(null);
  const userTypingRef = useRef(false);

  // Sync external updates (swap, current location, map tap, recent search)
  useEffect(() => {
    if (!userTypingRef.current) {
      setInputText(value?.name || '');
    }
  }, [value]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced 500ms Nominatim geocoding search
  useEffect(() => {
    if (!userTypingRef.current) return undefined;

    const query = inputText.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setErrorMsg('');
      setIsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setErrorMsg('');
      try {
        const nominatimResults = await searchLocations(query, controller.signal);
        // Also find cached transit stops matching the query so stops are easy to pick
        const localMatches = getCachedStops()
          .filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
          .slice(0, 3)
          .map((s) => ({
            id: `local_${s.id}`,
            name: s.name,
            displayName: `${s.name} · ${s.type.toUpperCase()} stop`,
            lat: s.lat,
            lng: s.lng,
            isLocalStop: true,
          }));

        const combined = [...localMatches, ...nominatimResults].slice(0, 6);
        setSuggestions(combined);
        setIsOpen(true);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setErrorMsg(
          err.message ||
            'Unable to fetch location suggestions. Check your connection or tap the map.'
        );
        // Still offer cached transit stop matches as fallback when offline/rate-limited
        const localMatches = getCachedStops()
          .filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
          .slice(0, 4)
          .map((s) => ({
            id: `local_${s.id}`,
            name: s.name,
            displayName: `${s.name} · Local transit stop`,
            lat: s.lat,
            lng: s.lng,
            isLocalStop: true,
          }));
        setSuggestions(localMatches);
        setIsOpen(localMatches.length > 0);
      } finally {
        setIsLoading(false);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputText]);

  const handleInputChange = (e) => {
    const nextText = e.target.value;
    userTypingRef.current = true;
    setInputText(nextText);
    onChangeLocation({ name: nextText, lat: null, lng: null });
  };

  const handleSelectSuggestion = (item) => {
    userTypingRef.current = false;
    setInputText(item.name);
    setIsOpen(false);
    setErrorMsg('');
    onChangeLocation({
      name: item.name,
      lat: item.lat,
      lng: item.lng,
    });
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
        </label>
        {rightAction}
      </div>

      <div className="relative">
        <Icon
          className={`w-4 h-4 ${iconColorClass} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`}
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          value={inputText}
          onChange={handleInputChange}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full min-h-[46px] pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
        {isLoading && (
          <Loader2
            className="w-4 h-4 text-blue-600 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2"
            aria-label="Searching locations"
          />
        )}
      </div>

      {errorMsg && (
        <p className="mt-1.5 text-xs text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </p>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1.5 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
        >
          {suggestions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleSelectSuggestion(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-start gap-2.5"
              >
                <MapPin
                  className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {item.displayName}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
