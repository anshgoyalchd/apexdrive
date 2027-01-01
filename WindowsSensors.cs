// Local read-only worker. Windows PowerShell compiles this file in memory.
// One request per line, EOF when the Node parent goes away.
using System;
using System.Collections.Generic;
using System.Management;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

public static class WindowsSensors {
    // Match WDDM counters to display adapters by LUID. Exclude software
    // adapters and unrelated devices (e.g. video accelerators and NPUs).
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct AdapterDesc {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string name;
        public uint vendor, device, sub, revision;
        public UIntPtr dedicated, system, shared;
        public long luid;
        public uint flags;
    }
    [DllImport("dxgi.dll")] static extern int CreateDXGIFactory1(ref Guid id, out IntPtr factory);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    delegate int EnumAdapter(IntPtr factory, uint index, out IntPtr adapter);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    delegate int GetDesc(IntPtr adapter, out AdapterDesc desc);
    static T Method<T>(IntPtr obj,int slot) where T:class {
        IntPtr vtable=Marshal.ReadIntPtr(obj);
        return Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(vtable,slot*IntPtr.Size),typeof(T)) as T;
    }
    static Dictionary<string,AdapterDesc> Adapters(){
        var result=new Dictionary<string,AdapterDesc>(StringComparer.OrdinalIgnoreCase);
        Guid iid=new Guid("770aae78-f26f-4dba-a829-253c83d1b387");
        IntPtr factory;
        if(CreateDXGIFactory1(ref iid,out factory)!=0)return result;
        try{
            var next=Method<EnumAdapter>(factory,12);
            for(uint i=0;i<32;i++){
                IntPtr ptr;
                if(next(factory,i,out ptr)!=0)break;
                try{
                    AdapterDesc a;
                    if(Method<GetDesc>(ptr,10)(ptr,out a)!=0||(a.flags&2)!=0)continue;
                    string id=String.Format("luid_0x{0:x8}_0x{1:x8}_phys_0",a.luid>>32,(uint)a.luid);
                    result[id]=a;
                }finally{Marshal.Release(ptr);}
            }
        }finally{Marshal.Release(factory);}
        return result;
    }

    [DllImport("pdh.dll")] static extern uint PdhOpenQueryW(IntPtr source,UIntPtr data,out IntPtr query);
    [DllImport("pdh.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern uint PdhAddEnglishCounterW(IntPtr query,string path,UIntPtr data,out IntPtr counter);
    [DllImport("pdh.dll")] static extern uint PdhCollectQueryData(IntPtr query);
    [DllImport("pdh.dll")] static extern uint PdhCloseQuery(IntPtr query);
    [DllImport("pdh.dll")] static extern uint PdhGetFormattedCounterArrayW(IntPtr counter,uint format,ref uint bytes,out uint count,IntPtr buffer);
    [StructLayout(LayoutKind.Sequential)] struct Value {public uint status;public double number;}
    [StructLayout(LayoutKind.Sequential)] struct Item {public IntPtr name;public Value value;}
    static IntPtr Counter(IntPtr query,string name){
        IntPtr ptr;
        return PdhAddEnglishCounterW(query,name,UIntPtr.Zero,out ptr)==0?ptr:IntPtr.Zero;
    }
    static Dictionary<string,double> Read(IntPtr counter){
        var result=new Dictionary<string,double>(StringComparer.OrdinalIgnoreCase);
        if(counter==IntPtr.Zero)return result;
        uint bytes=0,count;
        const uint real=0x200;
        PdhGetFormattedCounterArrayW(counter,real,ref bytes,out count,IntPtr.Zero);
        if(bytes==0||bytes>16777216)return result;
        IntPtr buffer=Marshal.AllocHGlobal((int)bytes);
        try{
            if(PdhGetFormattedCounterArrayW(counter,real,ref bytes,out count,buffer)!=0)return result;
            int stride=Marshal.SizeOf(typeof(Item));
            for(int i=0;i<count;i++){
                Item item=(Item)Marshal.PtrToStructure(IntPtr.Add(buffer,i*stride),typeof(Item));
                if(item.value.status<=1&&item.value.number>=0)
                    result[Marshal.PtrToStringUni(item.name)]=item.value.number;
            }
        }finally{Marshal.FreeHGlobal(buffer);}
        return result;
    }
    // Utilization is per process and engine. Sum each engine across processes,
    // then take the busiest engine, as in Windows Task Manager.
    static readonly Regex engineId=new Regex(@"^pid_\d+_(luid_.+?_phys_\d+)_eng_(\d+)_",RegexOptions.IgnoreCase);
    static double? Busy(string id, Dictionary<string,double> readings){
        var sums=new Dictionary<string,double>();
        double? peak=null;
        foreach(var pair in readings){
            var m=engineId.Match(pair.Key);
            if(!m.Success||!String.Equals(id,m.Groups[1].Value,StringComparison.OrdinalIgnoreCase))continue;
            string key=m.Groups[2].Value;
            double old;
            sums.TryGetValue(key,out old);
            sums[key]=old+pair.Value;
            peak=Math.Min(100,Math.Max(peak??0,sums[key]));
        }
        return peak;
    }

    [StructLayout(LayoutKind.Sequential)] struct Open {public long luid;public uint handle;}
    [StructLayout(LayoutKind.Sequential)] struct Query {public uint handle,type;public IntPtr data;public uint size;}
    [StructLayout(LayoutKind.Sequential)] struct Perf {
        public uint index;
        public ulong frequency,maxFrequency,overclock,bandwidth,pcie;
        public uint fan,power,temp;
        public byte state;
    }
    [DllImport("gdi32.dll")] static extern int D3DKMTOpenAdapterFromLuid(ref Open req);
    [DllImport("gdi32.dll")] static extern int D3DKMTQueryAdapterInfo(ref Query req);
    [DllImport("gdi32.dll")] static extern int D3DKMTCloseAdapter(ref uint handle);
    static Perf Sensors(long luid){
        var open=new Open{luid=luid};
        if(D3DKMTOpenAdapterFromLuid(ref open)!=0)return new Perf();
        int size=Marshal.SizeOf(typeof(Perf));
        IntPtr data=Marshal.AllocHGlobal(size);
        try{
            Marshal.StructureToPtr(new Perf(),data,false);
            var q=new Query{handle=open.handle,type=62,data=data,size=(uint)size};
            if(D3DKMTQueryAdapterInfo(ref q)==0)return (Perf)Marshal.PtrToStructure(data,typeof(Perf));
        }finally{Marshal.FreeHGlobal(data);D3DKMTCloseAdapter(ref open.handle);}
        return new Perf();
    }

    // Optional sensors from an already-running LibreHardwareMonitor or OpenHardwareMonitor instance.
    // No driver installation, fan controls or firmware writes.
    static DateTime retry;
    static Dictionary<string,double> Optional(string gpuName){
        var values=new Dictionary<string,double>();
        if(DateTime.UtcNow<retry)return values;
        foreach(string scope in new[]{@"root\LibreHardwareMonitor",@"root\OpenHardwareMonitor"})try{
            var gpuIds=new List<string>();
            using(var search=new ManagementObjectSearcher(scope,"SELECT Name,Identifier FROM Hardware"))
            using(var rows=search.Get()){
                foreach(ManagementObject row in rows)
                    if(String.Equals((string)row["Name"],gpuName,StringComparison.OrdinalIgnoreCase))
                        gpuIds.Add((string)row["Identifier"]);
            }
            using(var search=new ManagementObjectSearcher(scope,"SELECT Parent,Name,Value,SensorType FROM Sensor WHERE SensorType='Temperature' OR SensorType='Power' OR SensorType='Fan'"))
            using(var rows=search.Get()){
                foreach(ManagementObject row in rows){
                    if(row["Value"]==null)continue;
                    string parent=(string)row["Parent"],name=(string)row["Name"],kind=(string)row["SensorType"];
                    double v=Convert.ToDouble(row["Value"]);
                    if(Double.IsNaN(v)||Double.IsInfinity(v)||v<0)continue;
                    if(parent.Contains("cpu/")&&kind=="Temperature"&&v>0&&v<150){
                        if(name=="CPU Package"||name.Contains("Tctl/Tdie"))values["cpuTemp"]=v;
                        else if(System.Text.RegularExpressions.Regex.IsMatch(name,@"^CPU Core(?: #?\d+)?$")&&v>Get(values,"coreMax"))values["coreMax"]=v;
                    }
                    if(gpuIds.Count!=1||parent!=gpuIds[0])continue;
                    if(kind=="Temperature"&&(name=="GPU Core"||name=="GPU Temperature")&&v>0&&v<150)values["gpuTemp"]=v;
                    if(kind=="Fan"&&name.StartsWith("GPU Fan"))values["fan"]=v;
                    if(kind=="Power"&&(name=="GPU Package"||name=="GPU Power"||name=="GPU Board Power"))values["watts"]=v;
                }
            }
            return values;
        }catch(Exception){values.Clear();}
        retry=DateTime.UtcNow.AddSeconds(30);
        return values;
    }
    static double Get(Dictionary<string,double> values,string key){
        double v;
        return values.TryGetValue(key,out v)?v:0;
    }
    public static void Run(){
        var json=new JavaScriptSerializer();
        var adapters=Adapters();
        IntPtr q;
        if(PdhOpenQueryW(IntPtr.Zero,UIntPtr.Zero,out q)!=0)return;
        try{
            var engine=Counter(q,@"\GPU Engine(*)\Utilization Percentage");
            var dedicated=Counter(q,@"\GPU Adapter Memory(*)\Dedicated Usage");
            var shared=Counter(q,@"\GPU Adapter Memory(*)\Shared Usage");
            var thermal=Counter(q,@"\Thermal Zone Information(*)\High Precision Temperature");
            PdhCollectQueryData(q);
            while(Console.ReadLine()!=null){
                var data=new Dictionary<string,object>();
                PdhCollectQueryData(q);
                var engines=Read(engine);
                var used=Read(dedicated);
                var ram=Read(shared);
                string name="";
                double best=-1;
                foreach(var pair in adapters){
                    string id=pair.Key;
                    var a=pair.Value;
                    double? load=Busy(id,engines);
                    double score=(load??-1)*1e12+Get(used,id)+Get(ram,id);
                    if(score<=best&&name!="")continue;
                    best=score;name=a.name;
                    data.Clear();
                    data["gpuName"]=name;
                    if(load.HasValue)data["gpu"]=load.Value;
                    if(used.ContainsKey(id))data["dedicated"]=used[id];
                    if(ram.ContainsKey(id))data["shared"]=ram[id];
                    data["capacity"]=a.dedicated.ToUInt64();
                    try{
                        var perf=Sensors(a.luid);
                        if(perf.temp>0&&perf.temp<1500)data["gpuTemp"]=perf.temp/10.0;
                        if(perf.fan>0&&perf.fan<50000)data["fan"]=perf.fan;
                    }catch(EntryPointNotFoundException){}
                }
                foreach(var v in Read(thermal)){
                    double c=v.Value/10.0-273.15;
                    if(c>0&&c<150&&(!data.ContainsKey("zoneMax")||c>(double)data["zoneMax"]))data["zoneMax"]=c;
                }
                foreach(var v in Optional(name))data[v.Key]=v.Value;
                Console.WriteLine(json.Serialize(data));
            }
        }finally{PdhCloseQuery(q);}
    }
}
