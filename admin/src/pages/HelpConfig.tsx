import { useState, useEffect } from 'react';
import { Save, Plus, Trash2, GripVertical } from 'lucide-react';
import { fetchSiteConfig, updateSiteConfig, type SiteConfig, type FaqItem } from '../api';
import { showToast } from '../utils/toast';

export default function HelpConfig() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [wechatId, setWechatId] = useState('');
  const [phone, setPhone] = useState('');
  const [faqs, setFaqs] = useState<FaqItem[]>([]);

  useEffect(() => {
    fetchSiteConfig().then(res => {
      if (res.success && res.data) {
        setWechatId(res.data.wechatId || '');
        setPhone(res.data.phone || '');
        setFaqs(res.data.faqs || []);
      }
    }).catch(() => {
      showToast('加载失败', 'error');
    }).finally(() => setLoading(false));
  }, []);

  function addFaq() {
    const nextId = faqs.length > 0 ? Math.max(...faqs.map(f => f.id)) + 1 : 1;
    setFaqs(prev => [...prev, { id: nextId, question: '', answer: '' }]);
  }

  function removeFaq(id: number) {
    setFaqs(prev => prev.filter(f => f.id !== id));
  }

  function updateFaq(id: number, field: 'question' | 'answer', value: string) {
    setFaqs(prev => prev.map(f => f.id === id ? { ...f, [field]: value } : f));
  }

  async function handleSave() {
    const validFaqs = faqs.filter(f => f.question.trim() || f.answer.trim());
    setSaving(true);
    try {
      const res = await updateSiteConfig({
        wechatId,
        phone,
        faqs: validFaqs,
      });
      if (res.success) {
        showToast('保存成功');
        setFaqs(validFaqs);
      } else {
        showToast(res.errMsg || '保存失败', 'error');
      }
    } catch {
      showToast('保存失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>;
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">帮助与客服配置</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-black text-white py-2 px-5 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <Save size={14} strokeWidth={2} />
          {saving ? '保存中...' : '保存'}
        </button>
      </div>

      {/* Contact section */}
      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            联系方式 · 修改后将在小程序"帮助与客服"页面中显示
          </p>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">
                在线客服（微信号）
              </label>
              <input
                type="text"
                value={wechatId}
                onChange={e => setWechatId(e.target.value)}
                placeholder="请输入微信号"
                className="w-full p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs"
              />
              <p className="text-[10px] text-gray-400">显示在"在线客服"卡片下方</p>
            </div>
            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">
                电话客服
              </label>
              <input
                type="text"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="请输入客服电话"
                className="w-full p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs"
              />
              <p className="text-[10px] text-gray-400">显示在"电话客服"卡片下方，点击后直接拨打</p>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ section */}
      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            常见问题 · 可自由增删和编辑
          </p>
          <button
            onClick={addFaq}
            className="bg-black text-white py-1.5 px-4 text-[10px] uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-1.5"
          >
            <Plus size={12} strokeWidth={2} />
            添加问题
          </button>
        </div>

        <div className="divide-y divide-gray-100">
          {faqs.length === 0 && (
            <div className="p-8 text-center text-gray-400 text-xs uppercase tracking-widest">
              暂无常见问题，点击"添加问题"开始
            </div>
          )}
          {faqs.map((faq, index) => (
            <div key={faq.id} className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex items-center gap-2 pt-2 flex-shrink-0">
                  <GripVertical size={14} className="text-gray-300" />
                  <span className="text-gray-400 text-xs font-bold w-5 text-center">{index + 1}</span>
                </div>
                <div className="flex-1 space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
                      问题
                    </label>
                    <input
                      type="text"
                      value={faq.question}
                      onChange={e => updateFaq(faq.id, 'question', e.target.value)}
                      placeholder="输入问题"
                      className="w-full p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
                      回答
                    </label>
                    <textarea
                      value={faq.answer}
                      onChange={e => updateFaq(faq.id, 'answer', e.target.value)}
                      placeholder="输入回答"
                      rows={3}
                      className="w-full p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs resize-y"
                    />
                  </div>
                </div>
                <button
                  onClick={() => removeFaq(faq.id)}
                  className="text-gray-400 hover:text-red-600 transition-colors pt-2 flex-shrink-0"
                  title="删除此问题"
                >
                  <Trash2 size={15} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
