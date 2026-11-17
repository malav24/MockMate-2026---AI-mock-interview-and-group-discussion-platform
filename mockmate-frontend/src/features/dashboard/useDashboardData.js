import { useEffect, useMemo, useState } from 'react';
import { getPreparationPlan } from './NextStepPanel';
import { useAuth } from '@/context/AuthContext';
import { getSessionHistory } from '@/services/analyticsService';
import { getSavedResume } from '@/services/resumeService';

/**
 * useDashboardData — everything the student dashboard needs, in one place.
 *
 * Used by BOTH the full dashboard page and the dashboard shown on the 3D
 * laptop screen, so the data logic is written once and never duplicated.
 *
 * @returns {{ user, resume, history, isLoading, plan }}
 */
export function useDashboardData() {
  const { user } = useAuth();
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [resume] = useState(getSavedResume);

  // Load session history from the (mock) analytics service.
  useEffect(() => {
    let isCurrent = true;
    getSessionHistory().then((items) => {
      if (isCurrent) {
        setHistory(items);
        setIsLoading(false);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const plan = useMemo(() => getPreparationPlan({ user, resume, history }), [user, resume, history]);

  return { user, resume, history, isLoading, plan };
}
