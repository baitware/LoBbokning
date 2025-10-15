'use client';

import { useState, useEffect } from 'react';
import { Check, CheckCircle, Circle, Plus, Package, User, MapPin, Clock, Smartphone, Printer, Minus } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';
import { computeLinePrice } from '@/lib/pricing';
import ProductSelectionModal from './ProductSelectionModal';

interface Product {
  id: string;
  name: string;
  sku: string;
  type: string;
  defaultPrice?: number | null;
  studentPrice?: number | null;
  dealX?: number | null;
  dealPrice?: number | null;
  studentDealPrice?: number | null;
  storageUnit?: string | null;
  category?: { id: string; name: string; slug: string } | null;
}

interface PackageItem {
  qty: number;
  product: Product;
}

interface Package {
  id: string;
  name: string;
  sku: string | null;
  defaultPrice?: number | null;
  studentPrice?: number | null;
  dealX?: number | null;
  dealPrice?: number | null;
  studentDealPrice?: number | null;
  items: PackageItem[];
}

interface BookingLine {
  id: string;
  qty: number;
  rawLabel?: string | null;
  product?: Product | null;
  package?: Package | null;
}

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isStudent: boolean;
  section?: { name: string } | null;
  committee?: { name: string } | null;
}

interface BookingAccessory {
  id: string;
  accessoryId: string;
  name: string;
  variant?: string | null;
  qty: number;
  qtyPicked: number;
}

interface Booking {
  id: string;
  status: string;
  title: string | null;
  pickupAt: string;
  returnAt: string;
  customer: Customer;
  lines: BookingLine[];
  accessories?: BookingAccessory[];
}

interface PickedItem {
  lineId: string;
  itemName: string;
  requested: number;
  picked: number;
  isComplete: boolean;
  storageLocation?: string;
  category?: string;
  isAccessory?: boolean;
  productId?: string; // For additional items added during picking
  packageName?: string; // Name of the package this item belongs to
  packageId?: string; // ID of the package booking line
}

interface MobilePickingClientProps {
  booking: Booking;
}

// Define available accessories with color variants
const ACCESSORIES = [
  { id: 'xlr', name: 'XLR', variants: [
    { color: 'yellow', label: 'Gul', colorCode: '#FCD34D' },
    { color: 'green', label: 'Grön', colorCode: '#34D399' },
    { color: 'red', label: 'Röd', colorCode: '#F87171' }
  ]},
  { id: '230v', name: '230V', variants: [
    { color: 'yellow', label: 'Gul', colorCode: '#FCD34D' },
    { color: 'green', label: 'Grön', colorCode: '#34D399' },
    { color: 'red', label: 'Röd', colorCode: '#F87171' }
  ]},
  { id: 'grendosa', name: 'Grendosa', variants: [] },
  { id: 'aux-rca', name: 'AUX→RCA', variants: [] },
  { id: 'aux-dxlr', name: 'AUX→Dubbel XLR', variants: [] },
  { id: 'monojack', name: 'Monoplugg', variants: [] }
];

export default function MobilePickingClient({ booking }: MobilePickingClientProps) {
  const [pickedItems, setPickedItems] = useState<PickedItem[]>([]);
  const [additionalItems, setAdditionalItems] = useState<PickedItem[]>([]);
  const [accessories, setAccessories] = useState<Record<string, number>>({});
  const [showProductModal, setShowProductModal] = useState(false);
  const [currentPicker, setCurrentPicker] = useState('');
  const [isPickingComplete, setIsPickingComplete] = useState(false);

  // Initialize accessories from existing booking data if any
  useEffect(() => {
    if (booking.accessories && booking.accessories.length > 0) {
      const existingAccessories: Record<string, number> = {};
      booking.accessories.forEach(acc => {
        const key = acc.variant ? `${acc.accessoryId}-${acc.variant}` : acc.accessoryId;
        existingAccessories[key] = acc.qtyPicked;
      });
      setAccessories(existingAccessories);
    }
  }, [booking]);

  // Initialize picked items from booking lines
  useEffect(() => {
    const initialItems: PickedItem[] = [];
    
    booking.lines.forEach((line) => {
      if (line.product) {
        // Single product
        initialItems.push({
          lineId: line.id,
          itemName: line.product.name,
          requested: line.qty,
          picked: 0,
          isComplete: false,
          storageLocation: line.product.storageUnit || 'Unknown',
          category: line.product.category?.name || 'General',
          isAccessory: false,
          packageName: undefined,
          packageId: undefined,
        });
      } else if (line.package) {
        // Package items - store package info separately
        line.package.items.forEach((packageItem) => {
          initialItems.push({
            lineId: `${line.id}-${packageItem.product.id}`,
            itemName: packageItem.product.name,
            requested: packageItem.qty * line.qty,
            picked: 0,
            isComplete: false,
            storageLocation: packageItem.product.storageUnit || 'Unknown',
            category: packageItem.product.category?.name || 'General',
            isAccessory: false,
            packageName: line.package?.name,
            packageId: line.id,
          });
        });
      } else if (line.rawLabel) {
        // Raw/unmapped item
        initialItems.push({
          lineId: line.id,
          itemName: line.rawLabel,
          requested: line.qty,
          picked: 0,
          isComplete: false,
          storageLocation: 'To Be Determined',
          category: 'Unmapped',
          isAccessory: false,
          packageName: undefined,
          packageId: undefined,
        });
      }
    });
    
    setPickedItems(initialItems);
  }, [booking]);

  // Check if all items are picked
  useEffect(() => {
    const allItemsPicked = pickedItems.every(item => item.isComplete) && pickedItems.length > 0;
    setIsPickingComplete(allItemsPicked);
  }, [pickedItems]);

  const updatePickedQuantity = (lineId: string, newQuantity: number) => {
    setPickedItems(items => 
      items.map(item => 
        item.lineId === lineId 
          ? { 
              ...item, 
              picked: Math.max(0, Math.min(newQuantity, item.requested * 2)), // Allow up to 2x requested
              isComplete: newQuantity >= item.requested 
            }
          : item
      )
    );
  };

  const toggleItemComplete = (lineId: string) => {
    setPickedItems(items =>
      items.map(item =>
        item.lineId === lineId
          ? {
              ...item,
              picked: item.isComplete ? 0 : item.requested,
              isComplete: !item.isComplete
            }
          : item
      )
    );
  };

  const handleAddProducts = (items: { productId: string; qty: number; name: string; category: string }[]) => {
    items.forEach(item => {
      const newItem: PickedItem = {
        lineId: `additional-${Date.now()}-${item.productId}`,
        itemName: item.name,
        requested: item.qty,
        picked: item.qty,
        isComplete: true,
        storageLocation: 'Added during picking',
        category: item.category,
        isAccessory: false,
        productId: item.productId, // Store the actual product ID
        packageName: undefined,
        packageId: undefined,
      };
      setAdditionalItems(prev => [...prev, newItem]);
    });
  };

  const handleAccessoryChange = (accessoryKey: string, delta: number) => {
    setAccessories(prev => {
      const current = prev[accessoryKey] || 0;
      const newValue = Math.max(0, current + delta);
      if (newValue === 0) {
        const { [accessoryKey]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [accessoryKey]: newValue };
    });
  };

  const removeAdditionalItem = (lineId: string) => {
    setAdditionalItems(items => items.filter(item => item.lineId !== lineId));
  };

  // Group items for display
  const getGroupedItems = () => {
    const allItems = [...pickedItems, ...additionalItems];
    const packages: Record<string, { name: string; items: PickedItem[] }> = {};
    const standaloneItems: PickedItem[] = [];

    allItems.forEach(item => {
      if (item.packageName && item.packageId) {
        if (!packages[item.packageId]) {
          packages[item.packageId] = {
            name: item.packageName,
            items: []
          };
        }
        packages[item.packageId].items.push(item);
      } else {
        standaloneItems.push(item);
      }
    });

    return { packages, standaloneItems };
  };

  const completePickingProcess = async () => {
    try {
      // Prepare accessories data for API
      const accessoryData = Object.entries(accessories)
        .filter(([_, qty]) => qty > 0)
        .map(([key, qty]) => ({ type: key, quantity: qty }));

      const response = await fetch(`/api/bookings/${booking.id}/complete-picking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pickedItems: [...pickedItems, ...additionalItems],
          accessories: accessoryData,
          picker: currentPicker,
        }),
      });
      
      if (response.ok) {
        // Redirect to print/complete page
        window.location.href = `/bookings/${booking.id}/pick/complete`;
      } else {
        alert('Error completing picking process. Please try again.');
      }
    } catch (error) {
      console.error('Error completing picking:', error);
      alert('Error completing picking process. Please try again.');
    }
  };

  const totalItems = pickedItems.length + additionalItems.length;
  const completedItems = pickedItems.filter(item => item.isComplete).length + additionalItems.length;
  const progressPercentage = totalItems > 0 ? (completedItems / totalItems) * 100 : 0;

  const { packages, standaloneItems } = getGroupedItems();
  
  // Group standalone items by category for display
  const groupedStandaloneItems = standaloneItems.reduce((groups, item) => {
    const category = item.category || 'General';
    if (!groups[category]) groups[category] = [];
    groups[category].push(item);
    return groups;
  }, {} as Record<string, PickedItem[]>);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile-optimized header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <Package className="w-5 h-5 text-blue-600" />
              <h1 className="text-lg font-semibold">Picking Interface</h1>
            </div>
            <div className="text-sm text-gray-600">
              ID: #{booking.id.slice(-8)}
            </div>
          </div>
          
          {/* Progress bar */}
          <div className="mb-3">
            <div className="flex justify-between items-center mb-1">
              <span className="text-sm font-medium text-gray-700">
                Progress: {completedItems}/{totalItems} items
              </span>
              <span className="text-sm text-gray-600">
                {Math.round(progressPercentage)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-green-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
          </div>
          
          {/* Customer info */}
          <div className="bg-blue-50 rounded-lg p-3">
            <div className="flex items-center space-x-2 mb-2">
              <User className="w-4 h-4 text-blue-600" />
              <span className="font-medium text-blue-900">{booking.customer.name}</span>
              {booking.customer.isStudent && (
                <span className="px-2 py-1 bg-blue-200 text-blue-800 text-xs rounded">Student</span>
              )}
            </div>
            <div className="text-sm text-blue-700 space-y-1">
              <div className="flex items-center space-x-1">
                <Clock className="w-3 h-3" />
                <span>Pickup: {formatDateHuman(booking.pickupAt)}</span>
              </div>
              {(booking.customer.section || booking.customer.committee) && (
                <div className="flex items-center space-x-1">
                  <MapPin className="w-3 h-3" />
                  <span>
                    {booking.customer.section?.name} {booking.customer.committee?.name}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Picker assignment */}
      {!currentPicker && (
        <div className="p-4 bg-yellow-50 border-b border-yellow-200">
          <div className="flex items-center space-x-2 mb-2">
            <User className="w-4 h-4 text-yellow-600" />
            <span className="font-medium text-yellow-900">Assign Picker</span>
          </div>
          <input
            type="text"
            placeholder="Enter your name..."
            value={currentPicker}
            onChange={(e) => setCurrentPicker(e.target.value)}
            className="w-full px-3 py-2 border border-yellow-300 rounded-md focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
          />
        </div>
      )}

      {/* Items list */}
      <div className="p-4 space-y-6">
        {/* Package Items */}
        {Object.entries(packages).map(([packageId, packageData]) => (
          <div key={packageId} className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="bg-purple-50 px-4 py-3 border-b border-purple-200 rounded-t-lg">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-purple-600" />
                <h3 className="font-medium text-purple-900">{packageData.name}</h3>
              </div>
              <span className="text-sm text-purple-700">
                {packageData.items.filter(item => item.isComplete).length} of {packageData.items.length} items complete
              </span>
            </div>
            <div className="divide-y divide-gray-100">
              {packageData.items.map((item) => (
                <div key={item.lineId} className="p-4 pl-8 bg-purple-25">
                  <div className="flex items-start space-x-3">
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-purple-300 rounded-full"></div>
                      <button
                        onClick={() => toggleItemComplete(item.lineId)}
                        className="mt-1 flex-shrink-0"
                      >
                        {item.isComplete ? (
                          <CheckCircle className="w-5 h-5 text-green-600" />
                        ) : (
                          <Circle className="w-5 h-5 text-gray-400" />
                        )}
                      </button>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className={`font-medium ${item.isComplete ? 'text-green-900' : 'text-gray-900'}`}>
                          {item.itemName}
                        </h4>
                        <div className="text-right ml-2">
                          <div className="text-sm font-medium">
                            {item.picked} / {item.requested}
                          </div>
                        </div>
                      </div>
                      
                      <div className="text-sm text-gray-600 mb-3">
                        <div className="flex items-center space-x-1">
                          <MapPin className="w-3 h-3" />
                          <span>{item.storageLocation}</span>
                        </div>
                      </div>
                      
                      {/* Quantity controls */}
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => updatePickedQuantity(item.lineId, item.picked - 1)}
                          className="w-8 h-8 rounded-md border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50"
                          disabled={item.picked <= 0}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="0"
                          max={item.requested * 2}
                          value={item.picked}
                          onChange={(e) => updatePickedQuantity(item.lineId, parseInt(e.target.value) || 0)}
                          className="w-16 px-2 py-1 text-center border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <button
                          onClick={() => updatePickedQuantity(item.lineId, item.picked + 1)}
                          className="w-8 h-8 rounded-md border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50"
                        >
                          +
                        </button>
                        {item.picked >= item.requested && (
                          <Check className="w-5 h-5 text-green-600" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Standalone Items by Category */}
        {Object.entries(groupedStandaloneItems).map(([category, items]) => (
          <div key={category} className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 rounded-t-lg">
              <h3 className="font-medium text-gray-900">{category}</h3>
              <span className="text-sm text-gray-600">
                {items.filter(item => item.isComplete).length} of {items.length} complete
              </span>
            </div>
            <div className="divide-y divide-gray-100">
              {items.map((item) => (
                <div key={item.lineId} className="p-4">
                  <div className="flex items-start space-x-3">
                    <button
                      onClick={() => toggleItemComplete(item.lineId)}
                      className="mt-1 flex-shrink-0"
                    >
                      {item.isComplete ? (
                        <CheckCircle className="w-6 h-6 text-green-600" />
                      ) : (
                        <Circle className="w-6 h-6 text-gray-400" />
                      )}
                    </button>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className={`font-medium ${item.isComplete ? 'text-green-900' : 'text-gray-900'}`}>
                          {item.itemName}
                        </h4>
                        <div className="text-right ml-2">
                          <div className="text-sm font-medium">
                            {item.picked} / {item.requested}
                          </div>
                        </div>
                      </div>
                      
                      <div className="text-sm text-gray-600 mb-3">
                        <div className="flex items-center space-x-1">
                          <MapPin className="w-3 h-3" />
                          <span>{item.storageLocation}</span>
                        </div>
                      </div>
                      
                      {/* Quantity controls */}
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => updatePickedQuantity(item.lineId, item.picked - 1)}
                          className="w-8 h-8 rounded-md border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50"
                          disabled={item.picked <= 0}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="0"
                          max={item.requested * 2}
                          value={item.picked}
                          onChange={(e) => updatePickedQuantity(item.lineId, parseInt(e.target.value) || 0)}
                          className="w-16 px-2 py-1 text-center border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <button
                          onClick={() => updatePickedQuantity(item.lineId, item.picked + 1)}
                          className="w-8 h-8 rounded-md border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50"
                        >
                          +
                        </button>
                        {item.picked >= item.requested && (
                          <Check className="w-5 h-5 text-green-600" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Additional Items */}
        {additionalItems.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="bg-orange-50 px-4 py-2 border-b border-orange-200 rounded-t-lg">
              <h3 className="font-medium text-orange-900">Additional Items</h3>
              <span className="text-sm text-orange-700">
                Items added during picking
              </span>
            </div>
            <div className="divide-y divide-gray-100">
              {additionalItems.map((item) => (
                <div key={item.lineId} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <CheckCircle className="w-6 h-6 text-orange-600" />
                      <div>
                        <h4 className="font-medium text-gray-900">{item.itemName}</h4>
                        <div className="text-sm text-gray-600">
                          Qty: {item.picked} | Category: {item.category}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => removeAdditionalItem(item.lineId)}
                      className="px-2 py-1 text-xs text-red-600 border border-red-300 rounded hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add Rental Items Button */}
        <button
          onClick={() => setShowProductModal(true)}
          className="w-full p-4 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-gray-400 hover:text-gray-700 flex items-center justify-center space-x-2"
        >
          <Plus className="w-5 h-5" />
          <span>Add Rental Items</span>
        </button>
      </div>

      {/* Accessories Section */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">Included Accessories</h2>
          <p className="text-sm text-gray-600">Cables and accessories needed for the equipment</p>
        </div>
        
        <div className="p-4 space-y-4">
          {ACCESSORIES.map((accessory) => (
            <div key={accessory.id} className="border rounded-lg p-3 bg-gray-50">
              <h3 className="font-medium text-gray-900 mb-2">{accessory.name}</h3>
              
              {accessory.variants.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {accessory.variants.map((variant) => {
                    const key = `${accessory.id}-${variant.color}`;
                    const qty = accessories[key] || 0;
                    return (
                      <div key={variant.color} className="text-center">
                        <div 
                          className="w-6 h-6 rounded-full border-2 border-gray-300 mx-auto mb-1"
                          style={{ backgroundColor: variant.colorCode }}
                        />
                        <div className="text-xs text-gray-600 mb-2">{variant.label}</div>
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => handleAccessoryChange(key, -1)}
                            disabled={qty === 0}
                            className="p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-6 text-center font-medium text-sm">{qty}</span>
                          <button
                            onClick={() => handleAccessoryChange(key, 1)}
                            className="p-1 text-gray-500 hover:text-gray-700"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Quantity</span>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleAccessoryChange(accessory.id, -1)}
                      disabled={!accessories[accessory.id]}
                      className="p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center font-medium">
                      {accessories[accessory.id] || 0}
                    </span>
                    <button
                      onClick={() => handleAccessoryChange(accessory.id, 1)}
                      className="p-1 text-gray-500 hover:text-gray-700"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom action bar */}
      <div className="sticky bottom-0 bg-white border-t border-gray-200 p-4 shadow-lg">
        <div className="space-y-3">
          {/* Complete button */}
          <button
            onClick={completePickingProcess}
            disabled={!isPickingComplete || !currentPicker}
            className={`w-full py-3 px-4 rounded-lg font-medium text-center transition-colors ${
              isPickingComplete && currentPicker
                ? 'bg-green-600 text-white hover:bg-green-700'
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
          >
            {!currentPicker 
              ? 'Enter picker name to continue'
              : !isPickingComplete 
                ? `Complete ${totalItems - completedItems} remaining items`
                : 'Complete Picking Process'
            }
          </button>
          
          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-4 text-center text-sm">
            <div>
              <div className="font-medium text-gray-900">{completedItems}</div>
              <div className="text-gray-600">Completed</div>
            </div>
            <div>
              <div className="font-medium text-gray-900">{totalItems - completedItems}</div>
              <div className="text-gray-600">Remaining</div>
            </div>
            <div>
              <div className="font-medium text-gray-900">{additionalItems.length}</div>
              <div className="text-gray-600">Added</div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Selection Modal */}
      <ProductSelectionModal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        onAddItems={handleAddProducts}
        bookingId={booking.id}
      />
    </div>
  );
}