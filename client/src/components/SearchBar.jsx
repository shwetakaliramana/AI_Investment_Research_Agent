import { useState, useRef } from 'react';

const EXAMPLE_COMPANIES = ['Apple', 'Tesla', 'Reliance Industries', 'Nvidia', 'Netflix'];

export default function SearchBar({ onSearch, isLoading }) {
  const [value, setValue] = useState('');
  const inputRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed && !isLoading) {
      onSearch(trimmed);
    }
  };

  const handleExample = (company) => {
    setValue(company);
    inputRef.current?.focus();
  };

  return (
    <div className="search-container">
      <form onSubmit={handleSubmit}>
        <div className="search-wrapper">
          <span className="search-prefix">$</span>
          <input
            ref={inputRef}
            id="company-search-input"
            type="text"
            className="search-input"
            placeholder="Enter company name... (e.g. Apple, Reliance, Tesla)"
            value={value}
            onChange={e => setValue(e.target.value)}
            disabled={isLoading}
            autoFocus
            autoComplete="off"
          />
          <button
            id="research-submit-btn"
            type="submit"
            className="search-btn"
            disabled={!value.trim() || isLoading}
          >
            {isLoading ? (
              <>
                <div className="search-btn-spinner" />
                Researching
              </>
            ) : (
              <>
                <span>⟶</span>
                Analyze
              </>
            )}
          </button>
        </div>
      </form>

      <div className="search-examples">
        <span className="search-example-label">try:</span>
        {EXAMPLE_COMPANIES.map(company => (
          <button
            key={company}
            id={`example-${company.toLowerCase().replace(/\s+/g, '-')}`}
            className="search-example-chip"
            onClick={() => handleExample(company)}
            disabled={isLoading}
          >
            {company}
          </button>
        ))}
      </div>
    </div>
  );
}
