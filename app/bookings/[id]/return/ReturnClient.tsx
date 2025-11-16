'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X, AlertTriangle, ArrowLeft, DollarSign, Package } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';

interface Product {
  id: string;
  name: string;
  sku: string;
  type: string;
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
  items: PackageItem[];
}

interface BookingLine {
  id: string;
  qty: number;
  rawLabel?: string | null;
  product?: Product | null;
  package?: Package | null;
  qtyReturned: number;
  isDamaged: boolean;
  damageNotes?: string | null;
  damageCost?: number | null;
}

interface Customer {
  id: string;
  name: string;
  email: string;
}

interface Booking {
  id: string;
  status: string;
  title: string | null;
  returnAt: string;
  customer: Customer;
  lines: BookingLine[];
  accessories?: BookingAccessory[];
}

interface ReturnClientProps {
  booking: Booking;
}

interface BookingAccessory {
  id: string;
  accessoryId: string;
  name: string;
  variant?: string | null;
  qty: number;
  qtyPicked: number;
  qtyReturned: number;
}

interface ReturnItem {
  lineId: string;
  itemName: string;
  qty: number;
  qtyReturned: number;
  packageName?: string;
  packageId?: string;
}

interface PackageComponent {
  componentId: string;
  bookingLineId: string;
  product: Product;
  expectedQty: number;
  perPackageQty: number;
}

interface ComponentReturnState {
  qtyReturned: number;
  isDamaged: boolean;
  damagedQty: number;
  damageNotes: string;
  damageCost: number;
}

const componentKey = (lineId: string, productId: string) => `${lineId}::${productId}`;

export default function ReturnClient({ booking }: ReturnClientProps) {
  const router = useRouter();
  const [returnItems, setReturnItems] = useState<{ [key: string]: number }>({});
  const [damageItems, setDamageItems] = useState<{ [key: string]: { isDamaged: boolean; notes: string; cost: number; damagedQty: number } }>({});
  const [componentReturns, setComponentReturns] = useState<Record<string, ComponentReturnState>>({});
  const [accessoryReturns, setAccessoryReturns] = useState<{ [key: string]: number }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize return quantities based on what was picked up
  const initializeReturnData = () => {
    const items: { [key: string]: number } = {};
    const damages: { [key: string]: { isDamaged: boolean; notes: string; cost: number; damagedQty: number } } = {};
    const accessories: { [key: string]: number } = {};
    const components: Record<string, ComponentReturnState> = {};
    
    booking.lines.forEach((line) => {
      items[line.id] = line.qtyReturned || 0;
      damages[line.id] = {
        isDamaged: line.isDamaged || false,
        notes: line.damageNotes || '',
        cost: line.damageCost || 0,
        damagedQty: line.isDamaged ? Math.max(1, Math.min(line.qty, line.qtyReturned || line.qty)) : 0,
      };

      if (line.package) {
        line.package.items.forEach(pkgItem => {
          if (!pkgItem.product) return;
          const key = componentKey(line.id, pkgItem.product.id);
          const expectedQty = (line.qty || 1) * pkgItem.qty;
          components[key] = {
            qtyReturned: expectedQty,
            isDamaged: false,
            damagedQty: 0,
            damageNotes: '',
            damageCost: 0,
          };
        });
      }
    });

    // Initialize accessory returns
    if (booking.accessories) {
      booking.accessories.forEach((accessory) => {
        accessories[accessory.id] = accessory.qtyReturned || 0;
      });
    }
    
    setReturnItems(items);
    setDamageItems(damages);
    setComponentReturns(components);
    setAccessoryReturns(accessories);
  };

  // Initialize on component mount
  useEffect(() => {
    initializeReturnData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking]);

  const handleReturnQuantityChange = (lineId: string, quantity: number) => {
    setReturnItems(prev => ({
      ...prev,
      [lineId]: Math.max(0, quantity)
    }));
  };

  const handleDamageToggle = (lineId: string, maxQty: number) => {
    setDamageItems(prev => {
      const current = prev[lineId] || { isDamaged: false, notes: '', cost: 0, damagedQty: 0 };
      const nextDamaged = !current.isDamaged;
      return {
        ...prev,
        [lineId]: nextDamaged
          ? {
              ...current,
              isDamaged: true,
              damagedQty: current.damagedQty > 0 ? Math.min(maxQty, current.damagedQty) : 1,
            }
          : { ...current, isDamaged: false, notes: '', cost: 0, damagedQty: 0 },
      };
    });
  };

  const handleDamageQtyChange = (lineId: string, quantity: number, maxQty: number) => {
    const safe = Math.max(0, Math.min(maxQty, quantity));
    setDamageItems(prev => ({
      ...prev,
      [lineId]: {
        ...prev[lineId],
        damagedQty: safe,
      }
    }));
  };

  const handleDamageNotesChange = (lineId: string, notes: string) => {
    setDamageItems(prev => ({
      ...prev,
      [lineId]: {
        ...prev[lineId],
        notes
      }
    }));
  };

  const handleDamageCostChange = (lineId: string, cost: number) => {
    setDamageItems(prev => ({
      ...prev,
      [lineId]: {
        ...prev[lineId],
        cost: Math.max(0, cost)
      }
    }));
  };

  const handleAccessoryReturnChange = (accessoryId: string, quantity: number) => {
    setAccessoryReturns(prev => ({
      ...prev,
      [accessoryId]: Math.max(0, quantity)
    }));
  };

  const setComponentState = (componentId: string, updater: (prev: ComponentReturnState) => ComponentReturnState) => {
    setComponentReturns(prev => {
      const current = prev[componentId] || { qtyReturned: 0, isDamaged: false, damagedQty: 0, damageNotes: '', damageCost: 0 };
      return {
        ...prev,
        [componentId]: updater(current),
      };
    });
  };

  const handleComponentReturnQuantityChange = (componentId: string, quantity: number, maxQty: number) => {
    const safe = Math.max(0, Math.min(maxQty, quantity));
    setComponentState(componentId, prev => ({ ...prev, qtyReturned: safe }));
  };

  const handleComponentDamageToggle = (componentId: string, defaultDamageQty: number) => {
    setComponentState(componentId, prev => {
      const nextDamaged = !prev.isDamaged;
      return nextDamaged
        ? {
            ...prev,
            isDamaged: true,
            damagedQty: prev.damagedQty > 0 ? prev.damagedQty : Math.min(defaultDamageQty, prev.qtyReturned || defaultDamageQty || 1),
          }
        : { ...prev, isDamaged: false, damagedQty: 0, damageNotes: '', damageCost: 0 };
    });
  };

  const handleComponentDamageQtyChange = (componentId: string, quantity: number, maxQty: number) => {
    const safe = Math.max(0, Math.min(maxQty, quantity));
    setComponentState(componentId, prev => ({ ...prev, damagedQty: safe }));
  };

  const handleComponentDamageNotesChange = (componentId: string, notes: string) => {
    setComponentState(componentId, prev => ({ ...prev, damageNotes: notes }));
  };

  const handleComponentDamageCostChange = (componentId: string, cost: number) => {
    setComponentState(componentId, prev => ({ ...prev, damageCost: Math.max(0, cost) }));
  };

  const calculateTotalDamageCost = () => {
    const lineDamage = Object.values(damageItems).reduce((total, item) => {
      return total + (item.isDamaged ? item.cost : 0);
    }, 0);
    const componentDamage = Object.values(componentReturns).reduce((sum, item) => {
      return sum + (item.isDamaged ? item.damageCost : 0);
    }, 0);
    return lineDamage + componentDamage;
  };

  // Group items for display
  const getGroupedReturnItems = () => {
    const packages: Record<string, { name: string; components: PackageComponent[] }> = {};
    const standaloneLines: BookingLine[] = [];

    booking.lines.forEach(line => {
      if (line.package) {
        const pkgComponents: PackageComponent[] = line.package.items
          .filter(item => !!item.product)
          .map(item => ({
            componentId: componentKey(line.id, item.product!.id),
            bookingLineId: line.id,
            product: item.product!,
            expectedQty: (line.qty || 1) * item.qty,
            perPackageQty: item.qty,
          }));

        packages[line.id] = {
          name: line.package.name,
          components: pkgComponents,
        };
      } else {
        standaloneLines.push(line);
      }
    });

    return { packages, standaloneLines };
  };

  const handleSubmitReturn = async () => {
    setIsSubmitting(true);
    
    try {
      const response = await fetch(`/api/bookings/${booking.id}/return`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          returnItems,
          damageItems,
          accessoryReturns,
          componentReturns,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to process return');
      }

      const result = await response.json();
      
      // Redirect to completion page if all returned, otherwise back to preparation
      if (result.redirectTo) {
        router.push(result.redirectTo);
      } else {
        router.push(`/bookings/${booking.id}/prep`);
      }
    } catch (error) {
      console.error('Error processing return:', error);
      alert('Failed to process return. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const { packages, standaloneLines } = getGroupedReturnItems();
  const allPackagesReturned = Object.values(packages).every(pkg =>
    pkg.components.every(component => {
      const state = componentReturns[component.componentId];
      const returned = state ? state.qtyReturned : component.expectedQty;
      return returned >= component.expectedQty;
    })
  );
  const allStandaloneReturned = standaloneLines.every(line => {
    const returned = returnItems[line.id] || 0;
    return returned >= line.qty;
  });
  const allItemsReturned = allPackagesReturned && allStandaloneReturned;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-4xl space-y-6 px-4 pb-24">
      {/* Header */}
      <div className="space-y-4">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center text-blue-600 hover:text-blue-800 dark:text-blue-300"
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back
        </button>
        
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-gray-50">Return Equipment</h1>
          <div className="grid grid-cols-1 gap-4 text-sm text-gray-600 dark:text-gray-300 md:grid-cols-3">
            <div>
              <strong>Booking ID:</strong> {booking.id}
            </div>
            <div>
              <strong>Customer:</strong> {booking.customer?.name || 'N/A'}
            </div>
            <div>
              <strong>Return Date:</strong> {booking.returnAt ? formatDateHuman(booking.returnAt) : 'Not set'}
            </div>
          </div>
        </div>
      </div>

      {/* Return Checklist */}
      <div className="space-y-4">
        {/* Package Items */}
        {Object.entries(packages).map(([packageLineId, packageData]) => (
          <div key={packageLineId} className="rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="bg-purple-50 px-4 py-3 border-b border-purple-200 rounded-t-lg">
              <h3 className="text-lg font-semibold text-purple-900">{packageData.name}</h3>
              <p className="text-sm text-purple-700">Package with {packageData.components.length} components</p>
            </div>
            
            {packageData.components.map((component) => {
              const componentState = componentReturns[component.componentId] || {
                qtyReturned: component.expectedQty,
                isDamaged: false,
                damagedQty: 0,
                damageNotes: '',
                damageCost: 0,
              };
              const isFullyReturned = componentState.qtyReturned >= component.expectedQty;

              return (
                <div key={component.componentId} className="p-6 border-b border-gray-100 last:border-b-0 bg-purple-25">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3 flex-1">
                      <div className="w-2 h-2 bg-purple-300 rounded-full"></div>
                      <div>
                        <h4 className="text-lg font-semibold text-gray-900">
                          {component.product.name}
                        </h4>
                        <p className="text-sm text-gray-600">
                          Expected: {component.expectedQty} | Returned: {componentState.qtyReturned}
                        </p>
                      </div>
                    </div>
                    <div className={`p-2 rounded-full ${isFullyReturned ? 'bg-green-100' : 'bg-yellow-100'}`}>
                      {isFullyReturned ? (
                        <Check className="w-5 h-5 text-green-600" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-yellow-600" />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Return Quantity */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Return Quantity
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={component.expectedQty}
                        value={componentState.qtyReturned}
                        onChange={(e) =>
                          handleComponentReturnQuantityChange(
                            component.componentId,
                            parseInt(e.target.value) || 0,
                            component.expectedQty
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Damage Toggle */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Damage Status
                      </label>
                      <button
                        onClick={() =>
                          handleComponentDamageToggle(
                            component.componentId,
                            Math.max(1, component.expectedQty - componentState.qtyReturned)
                          )
                        }
                        className={`w-full px-3 py-2 rounded-md text-sm font-medium ${
                          componentState.isDamaged
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : 'bg-green-100 text-green-800 border border-green-300'
                        }`}
                      >
                        {componentState.isDamaged ? 'Damaged' : 'No Damage'}
                      </button>
                    </div>

                    {/* Damaged Quantity */}
                    {componentState.isDamaged && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Damaged Units
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={component.expectedQty}
                          value={componentState.damagedQty}
                          onChange={(e) =>
                            handleComponentDamageQtyChange(
                              component.componentId,
                              parseInt(e.target.value) || 0,
                              component.expectedQty
                            )
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    )}

                    {/* Damage Cost (only if damaged) */}
                    {componentState.isDamaged && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Damage Cost (SEK)
                        </label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={componentState.damageCost / 100}
                            onChange={(e) =>
                              handleComponentDamageCostChange(
                                component.componentId,
                                Math.round((parseFloat(e.target.value) || 0) * 100)
                              )
                            }
                            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Damage Notes (only if damaged) */}
                  {componentState.isDamaged && (
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Damage Notes
                      </label>
                      <textarea
                        value={componentState.damageNotes}
                        onChange={(e) => handleComponentDamageNotesChange(component.componentId, e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Describe the damage..."
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Standalone Items */}
        {standaloneLines.map((line) => {
          const returnQty = returnItems[line.id] || 0;
          const damageInfo = damageItems[line.id] || { isDamaged: false, notes: '', cost: 0, damagedQty: 0 };
          const isFullyReturned = returnQty >= line.qty;

          return (
            <div key={line.id} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {line.product?.name || line.rawLabel}
                  </h3>
                  <p className="text-sm text-gray-600">
                    Quantity: {line.qty} | Returned: {returnQty}
                  </p>
                </div>
                <div className={`p-2 rounded-full ${isFullyReturned ? 'bg-green-100' : 'bg-yellow-100'}`}>
                  {isFullyReturned ? (
                    <Check className="w-5 h-5 text-green-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-yellow-600" />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Return Quantity */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Return Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={line.qty}
                    value={returnQty}
                    onChange={(e) => handleReturnQuantityChange(line.id, parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Damage Toggle */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Damage Status
                  </label>
                  <button
                    onClick={() => handleDamageToggle(line.id, line.qty)}
                    className={`w-full px-3 py-2 rounded-md text-sm font-medium ${
                      damageInfo.isDamaged
                        ? 'bg-red-100 text-red-800 border border-red-300'
                        : 'bg-green-100 text-green-800 border border-green-300'
                    }`}
                  >
                    {damageInfo.isDamaged ? 'Damaged' : 'No Damage'}
                  </button>
                </div>

                {/* Damaged Units */}
                {damageInfo.isDamaged && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Damaged Units
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={line.qty}
                      value={damageInfo.damagedQty}
                      onChange={(e) => handleDamageQtyChange(line.id, parseInt(e.target.value) || 0, line.qty)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                {/* Damage Cost (only if damaged) */}
                {damageInfo.isDamaged && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Damage Cost (SEK)
                    </label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={damageInfo.cost / 100}
                        onChange={(e) => handleDamageCostChange(line.id, Math.round((parseFloat(e.target.value) || 0) * 100))}
                        className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Damage Notes (only if damaged) */}
              {damageInfo.isDamaged && (
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Damage Notes
                  </label>
                  <textarea
                    value={damageInfo.notes}
                    onChange={(e) => handleDamageNotesChange(line.id, e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Describe the damage..."
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Accessories Section */}
      {booking.accessories && booking.accessories.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 mb-6">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900">Returned Accessories</h2>
            <p className="text-sm text-gray-600">Cables and accessories that were picked up</p>
          </div>
          
          <div className="p-4 space-y-4">
            {booking.accessories.map((accessory) => {
              const returnedQty = accessoryReturns[accessory.id] || 0;
              const isFullyReturned = returnedQty >= accessory.qtyPicked;
              
              return (
                <div key={accessory.id} className="border rounded-lg p-4 bg-gray-50">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        {accessory.name}
                        {accessory.variant && (
                          <span className="ml-2 text-sm text-gray-600">({accessory.variant})</span>
                        )}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Picked: {accessory.qtyPicked} | Returned: {returnedQty}
                      </p>
                    </div>
                    <div className={`p-2 rounded-full ${isFullyReturned ? 'bg-green-100' : 'bg-yellow-100'}`}>
                      {isFullyReturned ? (
                        <Check className="w-4 h-4 text-green-600" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-yellow-600" />
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Return Quantity</span>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleAccessoryReturnChange(accessory.id, returnedQty - 1)}
                        disabled={returnedQty === 0}
                        className="p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50 border border-gray-300 rounded"
                      >
                        -
                      </button>
                      <span className="w-8 text-center font-medium">
                        {returnedQty}
                      </span>
                      <button
                        onClick={() => handleAccessoryReturnChange(accessory.id, returnedQty + 1)}
                        disabled={returnedQty >= accessory.qtyPicked}
                        className="p-1 text-gray-500 hover:text-gray-700 disabled:opacity-50 border border-gray-300 rounded"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Summary & Actions */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Return Summary</h3>
            <p className="text-sm text-gray-600">
              {allItemsReturned ? 'All items have been returned' : 'Some items are still missing'}
            </p>
            {calculateTotalDamageCost() > 0 && (
              <p className="text-sm text-red-600 mt-1">
                Total Damage Cost: {(calculateTotalDamageCost() / 100).toFixed(2)} SEK
              </p>
            )}
          </div>

          <div className="flex space-x-3">
            <button
              onClick={() => router.back()}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmitReturn}
              disabled={isSubmitting}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Processing...' : 'Complete Return'}
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
