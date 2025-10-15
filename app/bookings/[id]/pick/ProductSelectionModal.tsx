'use client';

import { useState, useEffect } from 'react';
import { X, Plus, Minus } from 'lucide-react';
import useSWR from 'swr';

interface Product {
  id: string;
  name: string;
  sku: string;
  type: string;
  defaultPrice: number;
  category: { id: string; name: string; slug: string } | null;
  available: number;
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface CatalogData {
  products: Product[];
  categories: Category[];
}

interface ProductSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddItems: (items: { productId: string; qty: number; name: string; category: string }[]) => void;
  bookingId: string;
}

const fetcher = (url: string) => fetch(url).then(res => res.json());

export default function ProductSelectionModal({ 
  isOpen, 
  onClose, 
  onAddItems, 
  bookingId 
}: ProductSelectionModalProps) {
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const { data: catalog, error, isLoading } = useSWR<CatalogData>(
    isOpen ? `/api/ui/catalog?bookingId=${bookingId}` : null,
    fetcher
  );

  // Reset selections when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedItems({});
      setSearchTerm('');
      setSelectedCategory('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleQuantityChange = (productId: string, delta: number) => {
    setSelectedItems(prev => {
      const current = prev[productId] || 0;
      const newQty = Math.max(0, current + delta);
      if (newQty === 0) {
        const { [productId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [productId]: newQty };
    });
  };

  const handleAddSelectedItems = () => {
    if (!catalog) return;
    
    const itemsToAdd = Object.entries(selectedItems).map(([productId, qty]) => {
      const product = catalog.products.find(p => p.id === productId);
      return {
        productId,
        qty,
        name: product?.name || 'Unknown',
        category: product?.category?.name || 'Other'
      };
    });
    
    onAddItems(itemsToAdd);
    onClose();
  };

  const filteredProducts = catalog?.products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || product.category?.id === selectedCategory;
    return matchesSearch && matchesCategory;
  }) || [];

  const totalSelectedItems = Object.values(selectedItems).reduce((sum, qty) => sum + qty, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Add Rental Items</h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-gray-200 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search Products
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name or SKU..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Categories</option>
                {catalog?.categories.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Products List */}
        <div className="flex-1 overflow-auto p-4">
          {isLoading && (
            <div className="text-center py-8 text-gray-500">Loading products...</div>
          )}
          
          {error && (
            <div className="text-center py-8 text-red-600">Failed to load products</div>
          )}
          
          {catalog && !isLoading && (
            <div className="grid gap-3">
              {filteredProducts.map(product => {
                const selectedQty = selectedItems[product.id] || 0;
                const isUnavailable = product.available <= 0;
                
                return (
                  <div 
                    key={product.id}
                    className={`border rounded-lg p-4 ${isUnavailable ? 'bg-gray-50 border-gray-200' : 'border-gray-200 hover:border-gray-300'}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-medium ${isUnavailable ? 'text-gray-500' : 'text-gray-900'}`}>
                          {product.name}
                        </h3>
                        <div className={`text-sm ${isUnavailable ? 'text-gray-400' : 'text-gray-600'}`}>
                          SKU: {product.sku} | Category: {product.category?.name || 'Other'}
                        </div>
                        <div className={`text-sm ${isUnavailable ? 'text-red-500' : 'text-green-600'}`}>
                          {isUnavailable ? 'Not available' : `Available: ${product.available}`}
                        </div>
                      </div>
                      
                      {!isUnavailable && (
                        <div className="flex items-center space-x-3">
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => handleQuantityChange(product.id, -1)}
                              disabled={selectedQty === 0}
                              className="p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-8 text-center font-medium">
                              {selectedQty}
                            </span>
                            <button
                              onClick={() => handleQuantityChange(product.id, 1)}
                              disabled={selectedQty >= product.available}
                              className="p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              
              {filteredProducts.length === 0 && catalog && (
                <div className="text-center py-8 text-gray-500">
                  No products found matching your criteria
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              {totalSelectedItems} item{totalSelectedItems !== 1 ? 's' : ''} selected
            </div>
            <div className="flex space-x-3">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAddSelectedItems}
                disabled={totalSelectedItems === 0}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add {totalSelectedItems} Item{totalSelectedItems !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}