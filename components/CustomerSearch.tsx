'use client';

import { useState, useRef, useEffect } from 'react';
import { useSWRConfig } from 'swr';
import CustomerEditButton from './CustomerEditButton';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  isStudent: boolean;
  _count: {
    bookings: number;
  };
}

interface CustomerSearchProps {
  selectedCustomer?: Customer | null;
  onCustomerSelect: (customer: Customer | null) => void;
  onCustomerCreate?: (customer: Customer) => void;
}

export default function CustomerSearch({ 
  selectedCustomer, 
  onCustomerSelect, 
  onCustomerCreate 
}: CustomerSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { mutate } = useSWRConfig();

  // Search customers
  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (query.length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    timeoutRef.current = setTimeout(async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/customers?q=${encodeURIComponent(query)}`);
        const data = await response.json();
        
        if (response.ok) {
          setResults(data.customers || []);
          setShowResults(true);
        } else {
          setError(data.error || 'Search failed');
        }
      } catch (err) {
        setError('Search failed');
      } finally {
        setLoading(false);
      }
    }, 300); // Debounce 300ms

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [query]);

  // Create new customer from email
  const createCustomer = async (email: string) => {
    try {
      setLoading(true);
      const response = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name: email })
      });

      const data = await response.json();
      
      if (response.ok) {
        const newCustomer = data.customer;
        onCustomerSelect(newCustomer);
        onCustomerCreate?.(newCustomer);
        setQuery('');
        setShowResults(false);
        mutate('/api/customers'); // Refresh cache
        return newCustomer;
      } else {
        setError(data.error || 'Failed to create customer');
      }
    } catch (err) {
      setError('Failed to create customer');
    } finally {
      setLoading(false);
    }
  };

  const selectCustomer = (customer: Customer) => {
    onCustomerSelect(customer);
    setQuery('');
    setShowResults(false);
  };

  const clearSelection = () => {
    onCustomerSelect(null);
    setQuery('');
    setShowResults(false);
  };

  // Check if query looks like an email that's not in results
  const isNewEmail = query.includes('@') && !results.some(c => c.email.toLowerCase() === query.toLowerCase());

  return (
    <div className="relative">
      {selectedCustomer ? (
        // Show selected customer
        <div className="bg-green-50 border border-green-200 rounded p-3">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="font-medium text-green-800">{selectedCustomer.name}</div>
              <div className="text-sm text-green-600">{selectedCustomer.email}</div>
              {selectedCustomer.phone && (
                <div className="text-sm text-green-600">{selectedCustomer.phone}</div>
              )}
              <div className="text-xs text-green-500 mt-1">
                {selectedCustomer._count.bookings} previous booking(s)
                {selectedCustomer.isStudent && ' • Student'}
              </div>
            </div>
            <div className="flex space-x-2">
              <CustomerEditButton
                customer={selectedCustomer}
                onCustomerUpdate={() => {
                  // Refresh customer data after edit
                  // The selected customer will be updated via the parent component
                }}
                variant="link"
                className="text-sm"
              />
              <button
                onClick={clearSelection}
                className="text-green-600 hover:text-green-800 text-sm"
              >
                Change
              </button>
            </div>
          </div>
        </div>
      ) : (
        // Show search input
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Customer
          </label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by email or name..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          
          {loading && (
            <div className="text-sm text-gray-500 mt-1">Searching...</div>
          )}
          
          {error && (
            <div className="text-sm text-red-600 mt-1">{error}</div>
          )}

          {/* Search Results */}
          {showResults && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
              {results.length > 0 ? (
                <>
                  {results.map((customer) => (
                    <button
                      key={customer.id}
                      onClick={() => selectCustomer(customer)}
                      className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                    >
                      <div className="font-medium">{customer.name}</div>
                      <div className="text-sm text-gray-600">{customer.email}</div>
                      <div className="text-xs text-gray-500">
                        {customer._count.bookings} booking(s)
                        {customer.isStudent && ' • Student'}
                      </div>
                    </button>
                  ))}
                </>
              ) : (
                <div className="px-3 py-2 text-gray-500">No customers found</div>
              )}
              
              {/* Create new customer option */}
              {isNewEmail && (
                <button
                  onClick={() => createCustomer(query)}
                  disabled={loading}
                  className="w-full text-left px-3 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 border-t border-blue-200 disabled:opacity-50"
                >
                  <div className="font-medium">Create new customer</div>
                  <div className="text-sm">{query}</div>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}