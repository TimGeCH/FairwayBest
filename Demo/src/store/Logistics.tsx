import { ArrowLeft, CheckCircle2, Truck, Package } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Logistics() {
  const navigate = useNavigate();
  const location = useLocation();
  const order = location.state?.order;

  const timeline = [
    { time: '2023-10-26 14:30', title: '已签收', desc: '您的包裹已由物业代签收。', active: true, icon: <CheckCircle2 size={16} /> },
    { time: '2023-10-26 09:15', title: '派送中', desc: '顺丰速运 派件员 正在为您派件。', active: false, icon: <Truck size={16} /> },
    { time: '2023-10-25 18:45', title: '运输中', desc: '快件已到达 深圳南山集散中心。', active: false, icon: <Truck size={16} /> },
    { time: '2023-10-25 10:20', title: '已揽收', desc: '顺丰速运 已收取快件。', active: false, icon: <Package size={16} /> },
    { time: '2023-10-25 09:00', title: '已发货', desc: '包裹正在等待揽收。', active: false, icon: <Package size={16} /> },
  ];

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      {/* Header */}
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">查看物流</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="bg-white p-4 border border-gray-200 mb-4 flex items-center gap-4">
          <div className="w-12 h-12 bg-gray-100 flex items-center justify-center rounded-full">
            <Truck size={24} strokeWidth={1.5} className="text-black" />
          </div>
          <div>
            <p className="text-xs font-bold text-black mb-1">顺丰速运</p>
            <p className="text-[10px] text-gray-500">运单号：SF1234567890123</p>
          </div>
        </div>

        <div className="bg-white p-6 border border-gray-200">
          <div className="relative border-l border-gray-200 ml-3 space-y-8">
            {timeline.map((item, index) => (
              <div key={index} className="relative pl-6">
                <div className={`absolute -left-[9px] top-0 w-4 h-4 rounded-full flex items-center justify-center bg-white ${item.active ? 'text-black' : 'text-gray-300'}`}>
                  {item.icon}
                </div>
                <div>
                  <h3 className={`text-xs font-bold ${item.active ? 'text-black' : 'text-gray-500'}`}>{item.title}</h3>
                  <p className={`text-[10px] mt-1 ${item.active ? 'text-gray-800' : 'text-gray-400'}`}>{item.desc}</p>
                  <p className="text-[9px] text-gray-400 mt-1">{item.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
