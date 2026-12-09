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
  iconColorClass = 'text-[#C084FC]',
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
        <label htmlFor={id} className="text-sm font-semibold text-[#F5F0FF]/90">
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
          className="w-full min-h-[46px] pl-10 pr-10 py-2.5 rounded-xl border border-[rgba(168,85,247,0.26)] bg-[#120F1C] text-[#F5F0FF] placeholder:text-[#F5F0FF]/45 text-sm focus:outline-none focus:ring-2 focus:ring-[#A855F7] focus:border-[#A855F7]"
        />
        {isLoading && (
          <Loader2
            className="w-4 h-4 text-[#C084FC] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2"
            aria-label="Searching locations"
          />
        )}
      </div>

      {errorMsg && (
        <p className="mt-1.5 text-xs text-[#C084FC] flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </p>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1.5 w-full bg-[#120F1C] border border-[rgba(192,132,252,0.34)] rounded-xl shadow-[0_20px_50px_rgba(5,3,10,0.95)] max-h-60 overflow-y-auto divide-y divide-[rgba(168,85,247,0.14)]"
        >
          {suggestions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleSelectSuggestion(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-[#1A1527] transition-colors flex items-start gap-2.5 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#C084FC] mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F5F0FF] truncate">{item.name}</p>
                  <p className="text-xs text-[#F5F0FF]/60 truncate">{item.displayName}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
