import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const leaveData = [
  { name: "Annual Leave", value: 45, color: "hsl(217 91% 35%)" },
  { name: "Sick Leave", value: 20, color: "hsl(0 84% 60%)" },
  { name: "Personal Leave", value: 15, color: "hsl(180 55% 40%)" },
  { name: "Remaining", value: 20, color: "hsl(210 20% 94%)" },
];

const pendingRequests = [
  { id: 1, name: "John Smith", days: 3, type: "Annual", avatar: "JS" },
  { id: 2, name: "Emma Wilson", days: 1, type: "Sick", avatar: "EW" },
  { id: 3, name: "Michael Brown", days: 5, type: "Personal", avatar: "MB" },
];

export const LeaveOverview = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.6 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <h3 className="text-lg font-semibold text-foreground mb-6">Leave Overview</h3>
      
      <div className="grid grid-cols-2 gap-6">
        {/* Pie Chart */}
        <div className="h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={leaveData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={2}
                dataKey="value"
              >
                {leaveData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(0 0% 100%)",
                  border: "1px solid hsl(214 32% 91%)",
                  borderRadius: "8px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex flex-col justify-center space-y-3">
          {leaveData.slice(0, 3).map((item) => (
            <div key={item.name} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm text-muted-foreground">{item.name}</span>
              </div>
              <span className="text-sm font-medium text-foreground">{item.value}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Requests */}
      <div className="mt-6 pt-6 border-t border-border">
        <h4 className="text-sm font-medium text-muted-foreground mb-4">
          Pending Approvals ({pendingRequests.length})
        </h4>
        <div className="space-y-3">
          {pendingRequests.map((request, index) => (
            <motion.div
              key={request.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 + index * 0.1 }}
              className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                  {request.avatar}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{request.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {request.days} days • {request.type}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button className="px-3 py-1 text-xs font-medium bg-success/10 text-success rounded-md hover:bg-success/20 transition-colors">
                  Approve
                </button>
                <button className="px-3 py-1 text-xs font-medium bg-destructive/10 text-destructive rounded-md hover:bg-destructive/20 transition-colors">
                  Deny
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};
