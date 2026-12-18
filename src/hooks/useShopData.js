import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import {
  subscribeBills,
  subscribeCustomers,
  subscribePayments,
} from '../services/shopService';

export function useShopData() {
  const { activeShop } = useAuth();
  const shopId = activeShop?.shopId;

  const [customers, setCustomers] = useState([]);
  const [bills, setBills] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(Boolean(shopId));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shopId) {
      return undefined;
    }

    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) {
        setLoading(false);
      }
    };

    const handleError = (err) => {
      setError(err?.message || 'Failed to load shop data from Firestore.');
      setLoading(false);
    };

    const unsubCustomers = subscribeCustomers(
      shopId,
      (rows) => {
        setCustomers(rows);
        markLoaded();
      },
      handleError
    );

    const unsubBills = subscribeBills(
      shopId,
      (rows) => {
        setBills(rows);
        markLoaded();
      },
      handleError
    );

    const unsubPayments = subscribePayments(
      shopId,
      (rows) => {
        setPayments(rows);
        markLoaded();
      },
      handleError
    );

    return () => {
      unsubCustomers();
      unsubBills();
      unsubPayments();
    };
  }, [shopId]);

  return {
    shopId,
    customers,
    bills,
    payments,
    loading,
    error,
  };
}
