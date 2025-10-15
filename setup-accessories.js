const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function setupAccessories() {
  try {
    console.log('Setting up accessories category and products...');
    
    // Create accessories category if it doesn't exist
    let accessoryCategory = await prisma.category.findFirst({
      where: { slug: 'accessories' }
    });
    
    if (!accessoryCategory) {
      accessoryCategory = await prisma.category.create({
        data: {
          name: 'Accessories',
          slug: 'accessories'
        }
      });
      console.log('Created accessories category');
    } else {
      console.log('Accessories category already exists');
    }
    
    // Define accessory items with color variants
    const accessories = [
      // XLR cables - different colors/lengths
      { name: 'XLR Cable - Yellow', sku: 'XLR-YEL', baseType: 'XLR', color: 'yellow' },
      { name: 'XLR Cable - Green', sku: 'XLR-GRN', baseType: 'XLR', color: 'green' },
      { name: 'XLR Cable - Red', sku: 'XLR-RED', baseType: 'XLR', color: 'red' },
      
      // 230V cables - different colors/lengths  
      { name: '230V Cable - Yellow', sku: '230V-YEL', baseType: '230V', color: 'yellow' },
      { name: '230V Cable - Green', sku: '230V-GRN', baseType: '230V', color: 'green' },
      { name: '230V Cable - Red', sku: '230V-RED', baseType: '230V', color: 'red' },
      
      // Other accessories
      { name: 'Grendosa', sku: 'GRENDOSA', baseType: 'grendosa', color: null },
      { name: 'AUX to RCA Cable', sku: 'AUX-RCA', baseType: 'AUX-RCA', color: null },
      { name: 'AUX to Dual XLR', sku: 'AUX-DXLR', baseType: 'AUX-DXLR', color: null },
      { name: 'Mono Jack Cable', sku: 'MONOJACK', baseType: 'monojack', color: null }
    ];
    
    // Create accessory products
    for (const accessory of accessories) {
      const existing = await prisma.product.findFirst({
        where: { sku: accessory.sku }
      });
      
      if (!existing) {
        await prisma.product.create({
          data: {
            name: accessory.name,
            sku: accessory.sku,
            type: 'UNTRACKED', // Accessories don't need stock tracking
            active: true,
            defaultPrice: 0, // Accessories are included free
            vatRate: 0.25,
            categoryId: accessoryCategory.id
          }
        });
        console.log(`Created: ${accessory.name}`);
      } else {
        console.log(`Exists: ${accessory.name}`);
      }
    }
    
    console.log('Accessories setup completed successfully!');
    
  } catch (error) {
    console.error('Error setting up accessories:', error);
  } finally {
    await prisma.$disconnect();
  }
}

setupAccessories();