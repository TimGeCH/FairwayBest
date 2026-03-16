import { useState } from 'react';
import { ArrowLeft, MessageCircle, Phone, FileText, ChevronRight, HelpCircle, RefreshCcw, Truck, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Help() {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      id: 1,
      question: '如何查询订单状态？',
      answer: '您可以在"我的"页面点击"全部订单"，在订单列表中查看每个订单的实时状态。发货后也可以点击"查看物流"获取详细配送信息。'
    },
    {
      id: 2,
      question: '支持哪些支付方式？',
      answer: '我们目前支持微信支付（人民币结算）和线下转账（澳币结算）。在结算页面您可以自由选择支付币种。'
    },
    {
      id: 3,
      question: '退换货政策是什么？',
      answer: '商品在不影响二次销售的情况下，支持7天无理由退换货。定制类商品（如球杆定制服务）除质量问题外不支持退换。'
    },
    {
      id: 4,
      question: '发货需要多长时间？',
      answer: '现货商品通常在支付成功后48小时内发货。预售或定制商品请参考商品详情页的预计发货时间。'
    },
    {
      id: 5,
      question: '如何联系人工客服？',
      answer: '您可以点击页面下方的"在线客服"按钮，或拨打我们的客服热线。工作时间为周一至周日 9:00-22:00。'
    }
  ];

  const toggleFaq = (id: number) => {
    setOpenFaq(openFaq === id ? null : id);
  };

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl pb-24">
      {/* Header */}
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">帮助与客服</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        {/* Contact Options */}
        <div className="bg-white p-6 mb-4 border-b border-gray-200">
          <h2 className="text-xs font-bold uppercase tracking-widest text-black mb-6">联系我们</h2>
          <div className="grid grid-cols-2 gap-4">
            <button className="flex flex-col items-center justify-center p-6 border border-gray-200 hover:border-black hover:bg-gray-50 transition-colors group">
              <MessageCircle size={24} strokeWidth={1.5} className="mb-3 text-black group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-black">在线客服</span>
              <span className="text-[9px] text-gray-400 mt-1">9:00 - 22:00</span>
            </button>
            <button className="flex flex-col items-center justify-center p-6 border border-gray-200 hover:border-black hover:bg-gray-50 transition-colors group">
              <Phone size={24} strokeWidth={1.5} className="mb-3 text-black group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-black">电话客服</span>
              <span className="text-[9px] text-gray-400 mt-1">400-123-4567</span>
            </button>
          </div>
        </div>

        {/* FAQ */}
        <div className="bg-white border-t border-gray-200">
          <div className="p-6 border-b border-gray-100 flex items-center gap-2">
            <HelpCircle size={16} strokeWidth={2} className="text-black" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-black">常见问题</h2>
          </div>
          <div className="flex flex-col">
            {faqs.map((faq) => (
              <div key={faq.id} className="border-b border-gray-100 last:border-0">
                <button 
                  onClick={() => toggleFaq(faq.id)}
                  className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="text-xs font-bold text-black">{faq.question}</span>
                  <ChevronRight 
                    size={16} 
                    strokeWidth={1.5} 
                    className={`text-gray-400 transition-transform duration-300 ${openFaq === faq.id ? 'rotate-90' : ''}`} 
                  />
                </button>
                <div 
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${
                    openFaq === faq.id ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <p className="p-5 pt-0 text-xs text-gray-500 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
