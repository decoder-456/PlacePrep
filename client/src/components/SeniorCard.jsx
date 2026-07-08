import { Link } from 'react-router-dom';

const SeniorCard = ({ profile }) => {
  const user = profile.user || {};
  
  // Helper to get initials
  const getInitials = (name) => {
    if (!name) return 'S';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  // Safe parsing of LC/CF stats from cpHandles (mock for now or use actual stats if they exist in user)
  const lcSolved = user.cpHandles?.leetcode ? 'Synced' : 'N/A';
  const cfRating = user.cpHandles?.codeforces ? 'Synced' : 'N/A';

  return (
    <div className="w-full bg-white rounded-[16px] border border-slate-200 shadow-sm p-6 transition-transform hover:-translate-y-1">
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-3">
          {user.avatar ? (
            <img src={user.avatar} alt={user.name} className="w-10 h-10 rounded-full object-cover" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              {getInitials(user.name)}
            </div>
          )}
          <div>
            <div className="font-semibold text-slate-900 text-[15px]">{user.name || 'Unknown User'}</div>
            <div className="text-[13px] text-slate-500 font-mono">
              {profile.company || 'Company'} · {user.branch || 'Branch'} {user.graduationYear ? `${user.graduationYear} batch` : ''}
            </div>
          </div>
        </div>
        <span className="bg-blue-50 text-blue-600 text-[11px] font-bold px-2 py-1 rounded">
          {profile.role || 'Role'}
        </span>
      </div>
      
      <hr className="border-slate-100 mb-4" />
      
      <div className="flex items-center gap-4 text-[13px] text-slate-600 font-mono mb-5">
        <div><span className="font-bold text-slate-900">LC:</span> {lcSolved}</div>
        <div><span className="font-bold text-slate-900">CF:</span> {cfRating}</div>
        <div><span className="font-bold text-slate-900">GPA:</span> {user.cgpa || 'N/A'}</div>
      </div>
      
      <div className="flex gap-3">

        <Link
          to={`/chat/${user._id}`}
          className="flex-1 flex justify-center items-center bg-indigo-600 text-white font-semibold text-[13px] py-2 rounded-xl hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200"
        >
          Message
        </Link>
      </div>
    </div>
  );
};

export default SeniorCard;
