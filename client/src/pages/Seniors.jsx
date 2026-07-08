import { useState, useEffect } from 'react';
import profileApi from '../api/profileApi';
import SeniorCard from '../components/SeniorCard';

const Seniors = () => {
  const [seniors, setSeniors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchSeniors = async () => {
      try {
        const res = await profileApi.getSeniors({ limit: 50 });
        setSeniors(res.data.data);
      } catch (err) {
        setError('Failed to load senior profiles');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchSeniors();
  }, []);

  return (
    <div className="w-full max-w-6xl mx-auto py-8">
      <div className="mb-10">
        <span className="text-indigo-600 text-[13px] font-semibold uppercase tracking-widest mb-3 block">Senior Hub</span>
        <h1 className="font-display text-[36px] font-bold text-slate-900 leading-[1.2] mb-3">
          Learn from people who've been there
        </h1>
        <p className="text-slate-600 text-[16px] max-w-2xl leading-relaxed">
          No more guessing what it takes. Browse detailed profiles of seniors placed at your dream companies. See their actual resumes, their DSA stats, and their exact interview experiences.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : error ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl text-center">{error}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {seniors.map((senior) => (
            <SeniorCard key={senior._id} profile={senior} />
          ))}
          {seniors.length === 0 && (
            <div className="col-span-full text-center py-20 text-slate-500">
              No senior profiles found.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Seniors;
