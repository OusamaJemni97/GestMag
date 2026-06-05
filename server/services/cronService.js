import cron from 'node-cron';
import { checkLowStock, sendAlertEmail } from './alertService.js';
import { emitLowStockAlert } from './socketService.js';

let lastLowStockCount = 0;

export const startCronJobs = () => {
  // Vérifier le stock bas toutes les heures
  cron.schedule('0 * * * *', async () => {
    console.log('🔄 [Cron] Vérification des stocks bas...');

    try {
      const lowStockProducts = await checkLowStock();

      if (lowStockProducts.length > 0) {
        console.log(`⚠️ [Cron] ${lowStockProducts.length} produit(s) sous le seuil minimum`);

        emitLowStockAlert(lowStockProducts);

        // Envoyer email seulement si le nombre a changé (évite spam)
        if (lowStockProducts.length !== lastLowStockCount) {
          await sendAlertEmail(lowStockProducts);
          lastLowStockCount = lowStockProducts.length;
        }
      } else {
        if (lastLowStockCount > 0) {
          console.log('✅ [Cron] Tous les stocks sont revenus à la normale');
        }
        lastLowStockCount = 0;
      }
    } catch (err) {
      console.error('❌ [Cron] Erreur:', err.message);
    }
  });

  console.log('⏰ Cron jobs démarrés (vérification stock bas toutes les heures)');
};
