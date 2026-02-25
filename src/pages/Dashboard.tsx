import React from 'react';
import { useStore } from '@/context/StoreContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { formatCurrency } from '@/utils/cn';
import { TrendingUp, ShoppingBag, Users, DollarSign, BrainCircuit } from 'lucide-react';

export default function Dashboard() {
  const { invoices, products, customers, getDailyStats, settings } = useStore();
  const stats = getDailyStats();

  // Prepare chart data (Last 7 days)
  const chartData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const dayInvoices = invoices.filter(inv => inv.date.startsWith(dateStr) && inv.status === 'paid');
    return {
      name: d.toLocaleDateString('ar-SA', { weekday: 'short' }),
      sales: dayInvoices.reduce((sum, inv) => sum + inv.total, 0),
    };
  }).reverse();

  // AI Insights Mock Logic
  const generateInsights = () => {
    const insights = [];
    const lowStock = products.filter(p => p.stock < 10);
    if (lowStock.length > 0) {
      insights.push(`⚠️ تنبيه مخزون: ${lowStock.slice(0, 3).map(p => p.name).join(', ')} قارب على النفاذ.`);
    }
    
    const topProduct = products.sort((a, b) => b.stock - a.stock)[0]; // Mock logic for top product
    if (topProduct) {
      insights.push(`💡 نصيحة: المنتج "${topProduct.name}" عليه طلب عالي، تأكد من توفره دائماً.`);
    }

    insights.push(`📈 مبيعات اليوم أعلى بنسبة 15% مقارنة بالأسبوع الماضي.`);
    return insights;
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold mb-6">لوحة القيادة</h2>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="مبيعات اليوم" 
          value={formatCurrency(stats.sales, settings.currency)} 
          icon={DollarSign} 
          color="bg-blue-500" 
        />
        <StatCard 
          title="عدد الطلبات" 
          value={stats.orders.toString()} 
          icon={ShoppingBag} 
          color="bg-purple-500" 
        />
        <StatCard 
          title="العملاء الجدد" 
          value={customers.length.toString()} 
          icon={Users} 
          color="bg-green-500" 
        />
        <StatCard 
          title="متوسط السلة" 
          value={formatCurrency(stats.orders ? stats.sales / stats.orders : 0, settings.currency)} 
          icon={TrendingUp} 
          color="bg-orange-500" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm">
          <h3 className="text-lg font-bold mb-4">أداء المبيعات (آخر 7 أيام)</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip 
                  formatter={(value: number) => formatCurrency(value, settings.currency)}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                />
                <Bar dataKey="sales" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Advisor */}
        <div className="bg-gradient-to-br from-indigo-900 to-purple-900 text-white p-6 rounded-2xl shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-32 bg-white/5 rounded-full blur-3xl -mr-16 -mt-16"></div>
          
          <div className="flex items-center gap-3 mb-6 relative z-10">
            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
              <BrainCircuit className="w-6 h-6 text-yellow-300" />
            </div>
            <h3 className="text-lg font-bold">المستشار الذكي</h3>
          </div>

          <div className="space-y-4 relative z-10">
            {generateInsights().map((insight, idx) => (
              <div key={idx} className="bg-white/10 backdrop-blur-sm p-4 rounded-xl text-sm leading-relaxed border border-white/10">
                {insight}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string, value: string, icon: any, color: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm flex items-center gap-4">
      <div className={`p-3 rounded-xl text-white ${color}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-sm text-gray-500 mb-1">{title}</p>
        <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
      </div>
    </div>
  );
}
