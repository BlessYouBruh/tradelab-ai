using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly:System.Reflection.AssemblyVersion("1.0.0.15")]
[assembly:System.Reflection.AssemblyInformationalVersion("1.0.0")]
class TradeLab : Form {
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();
    void AttachResearch(CoreWebView2 core,string home){
        const string page="https://tradelab.example/index.html";
        System.Threading.CancellationTokenSource active=null;
        core.NavigationStarting+=(s,e)=>{if(active!=null)active.Cancel();};
        FormClosed+=(s,e)=>{if(active!=null)active.Cancel();};
        core.WebMessageReceived+=async(s,e)=>{
            if(IsDisposed||e.Source!=page||core.Source!=page)return;
            string cmd;
            try{cmd=e.TryGetWebMessageAsString();}catch{return;}
            if(cmd==null||cmd.Length>70||!System.Text.RegularExpressions.Regex.IsMatch(cmd,@"\Astudy:(list|cancel|(?:M?NQ|M?ES)[HMUZ]\d{2}):[a-z0-9-]{1,40}\z"))return;
            var part=cmd.Split(':');
            string id=part[2];
            Action<object> send=value=>{
                if(!IsDisposed&&core.Source==page)core.PostWebMessageAsJson(new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(new {kind="research15",id,value}));
            };
            if(part[1]=="list"){
                try{send(new {kind="list",keys=FirstRate.Contracts(home)});}catch{send(new {kind="list",keys=new string[0]});}
                return;
            }
            if(active!=null)active.Cancel();
            if(part[1]=="cancel")return;
            using(var source=new System.Threading.CancellationTokenSource()){
                active=source;
                try{
                    var pages=await Task.Run(()=>FirstRate.Pages(home,part[1],source.Token));
                    foreach(var item in pages){
                        source.Token.ThrowIfCancellationRequested();
                        send(item);
                        await Task.Delay(10,source.Token);
                    }
                    send(new {kind="done"});
                }catch(OperationCanceledException){}catch{send(new {kind="error"});}
                finally{if(active==source)active=null;}
            }
        };
    }
    void AttachSamples(CoreWebView2 core){
        const string page="https://tradelab.example/index.html";
        string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TradeLabAI","Samples-v1");
        bool busy=false;
        core.WebMessageReceived+=async(sender,e)=>{
            if(busy||e.Source!=page||IsDisposed||core.Source!=page)return;
            string cmd;
            try{cmd=e.TryGetWebMessageAsString();}catch{return;}
            if(cmd==null||!System.Text.RegularExpressions.Regex.IsMatch(cmd,@"\Afr:(open|sync|weekly|remove):(NQ|MNQ|ES|MES)\z"))return;
            busy=true;
            var parts=cmd.Split(':');
            string root=parts[2],mode=parts[1],flag=Path.Combine(home,root+".weekly");
            string message="Sample unavailable. Check permissions and storage.";
            try{
                Directory.CreateDirectory(home);
                // Preserve flags for separately authorized builds. Never initiate downloads in this preview.
                bool weekly=false;
                await Task.Yield();
                if(IsDisposed||core.Source!=page)return;
                if(mode=="sync"||mode=="weekly"){
                    message="Download unavailable pending distributed retrieval permission.";
                }else if(mode=="remove"){
                    if(MessageBox.Show(this,"Remove all encrypted FirstRate "+root+" samples and stop weekly checks?",Text,MessageBoxButtons.YesNo)==DialogResult.Yes){
                        File.Delete(flag);
                        foreach(string file in Directory.GetFiles(home,root+"*.bin*"))File.Delete(file);
                        message="Removed. Weekly checks off.";
                    }else message="Removal cancelled.";
                }else{
                    bool update=mode=="sync"||mode=="weekly";
                    if(update&&MessageBox.Show(this,"Download FirstRate "+root+" public samples for private analysis under firstratedata.com/about/license? Store encrypted locally until removed. "+(mode=="weekly"?"Check again weekly while open and at startup.":"Manual updates only. This disables weekly checks."),Text,MessageBoxButtons.YesNo)!=DialogResult.Yes){
                        message="Unchanged.";
                    }else{
                        if(update){
                            weekly=mode=="weekly";
                            if(!weekly)File.Delete(flag);
                        }
                        if(weekly&&(!File.Exists(flag)||File.GetLastWriteTimeUtc(flag)<=DateTime.UtcNow.AddDays(-7)))update=true;
                        if(update&&weekly)File.WriteAllText(flag,"weekly");
                        string result=await Task.Run(()=>FirstRate.Run(home,root,update));
                        if(update&&weekly&&result.StartsWith("Update failed"))File.SetLastWriteTimeUtc(flag,DateTime.UtcNow.AddDays(-6));
                        message=(weekly?"Weekly checks on":"Local only · downloads paused")+" · "+result;
                    }
                }
            }catch{message="Sample operation failed. Check storage and try again.";}
            finally{busy=false;}
            if(!IsDisposed&&core.Source==page)core.PostWebMessageAsJson(new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(new {kind="sample14",root,message}));
        };
    }
    [STAThread] static void Main(string[] args){
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.Run(new TradeLab(args.Length==1 && args[0]=="--review"));
    }
    void OpenReference(string url){
        Uri uri;
        if(!Uri.TryCreate(url,UriKind.Absolute,out uri)||uri.Scheme!="https"||!uri.IsDefaultPort||uri.UserInfo!="")return;
        string[] allowed={"firstratedata.com","support.lucidtrading.com","help.topstep.com","help.myfundedfutures.com","help.oanda.com","www.tradingview.com","www.bankofcanada.ca","www.kraken.com","www.bitstamp.net","www.dukascopy.com","data.binance.vision"};
        if(Array.IndexOf(allowed,uri.Host)<0)return;
        if(uri.Host=="firstratedata.com"&&uri.PathAndQuery!="/about/license")return;
        if(MessageBox.Show("Open "+uri.Host+" in your browser?",Text,MessageBoxButtons.YesNo)==DialogResult.Yes){
            try{System.Diagnostics.Process.Start(uri.AbsoluteUri);}catch(Exception ex){MessageBox.Show(ex.Message,Text);}
        }
    }
    TradeLab(bool review){
        Text="TradeLab AI";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(17,17,20);
        MinimumSize=new Size(380,540);
        ClientSize=new Size(1366,900);
        if(review){StartPosition=FormStartPosition.Manual;Location=new Point(-4000,0);}
        else WindowState=FormWindowState.Maximized;
        Shown+=async delegate {
            var root=Application.StartupPath;
            var profile=review?Path.Combine(Path.GetTempPath(),"TradeLab-"+Guid.NewGuid()):
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TradeLabAI","WebView2");
            try {
                var view=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
                Controls.Add(view);
                await view.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null,profile));
                var core=view.CoreWebView2;
                core.Settings.AreHostObjectsAllowed=false;
                core.Settings.IsWebMessageEnabled=true;
                if(review)Practice.CheckFixtures();
                new Practice(core,this,review);
                if(!review)AttachSamples(core);
                AttachResearch(core,review?Path.Combine(root,"isolated-archives"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TradeLabAI","Samples-v1"));
                core.Settings.AreDevToolsEnabled=false;
                core.ContainsFullScreenElementChanged+=(s,e)=>{
                    FormBorderStyle=core.ContainsFullScreenElement?FormBorderStyle.None:FormBorderStyle.Sizable;
                    if(core.ContainsFullScreenElement)WindowState=FormWindowState.Maximized;
                };
                core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
                core.NewWindowRequested+=(s,e)=>{
                    e.Handled=true;
                    var url=e.Uri; if(!review && e.IsUserInitiated)BeginInvoke(new Action(()=>OpenReference(url)));
                };
                const string origin="https://tradelab.example/";
                core.NavigationStarting+=(s,e)=>{if(!e.Uri.StartsWith(origin,StringComparison.Ordinal))e.Cancel=true;};
                core.SetVirtualHostNameToFolderMapping("tradelab.example",Path.Combine(root,"site"),CoreWebView2HostResourceAccessKind.DenyCors);
                // Only this local evaluation pack can enter the page. No arbitrary file bridge.
                core.NavigationCompleted+=async (sender,nav)=>{
                    if(!nav.IsSuccess||core.Source!=origin+"index.html")return;
                    var pins=new System.Collections.Generic.Dictionary<string,string>{
                        {"NQ","16b247ef74a58fe42d9a4b47d11ce8d4d1d3fc3c5a9bfedbceb5f63cd2dff5af"},
                        {"ES","6f6d44555203bc6f9a0498aa2373060f2dfc9176b967f1b0b5f27857f4b00f91"},
                        {"MNQ","dbb69b3cb9f25907c6b3aee759815838df00b8e11801449162d598e79e409c99"},
                        {"MES","ec2f639f98575d31087dbd7fe8ea1b791e8c5ad8e2375b77158d38aa5460b567"}
                    };
                    foreach(var pair in pins){
                        var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TradeLabAI","ResearchSamples","010C1",pair.Key+".json");
                        try{
                            var file=new FileInfo(path);
                            if(!file.Exists||file.Length>500000||file.Attributes.HasFlag(FileAttributes.ReparsePoint))continue;
                            var bytes=File.ReadAllBytes(path);
                            using(var sha=System.Security.Cryptography.SHA256.Create()){
                                if(BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant()!=pair.Value)continue;
                            }
                            if(core.Source!=origin+"index.html")return;
                            await core.ExecuteScriptAsync("(window.privateSample??={})['"+pair.Key+"']='"+Convert.ToBase64String(bytes)+"';void 0");
                        }catch(IOException){}catch(UnauthorizedAccessException){}catch(InvalidOperationException){}
                    }
                };
                core.Navigate(origin+"index.html");
                if(!review)return;
                for(int i=0;i<60;i++){
                    await Task.Delay(200);
                    if(await core.ExecuteScriptAsync("!!document.querySelector('#studyLine canvas')")== "true")break;
                }
                await Task.Delay(2200);
                using(var file=File.Create(Path.Combine(root,"intro.png")))
                    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,file);
                await core.ExecuteScriptAsync("document.querySelector('#enterDesk').click()");
                await Task.Delay(550);
                using(var file=File.Create(Path.Combine(root,"desktop-preview.png")))
                    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,file);
                var info=await core.ExecuteScriptAsync("([document.title,document.querySelector('meta[name=build]').content,document.querySelector('#connect').disabled,document.fonts.check('14px Inter'),!!document.querySelector('#studyLine canvas')])");
                if(await core.ExecuteScriptAsync("document.querySelector('#fee13').value='1';document.querySelector('#slip13').value='1';document.querySelector('#make13').click();document.querySelector('#code13').value.startsWith('//@version=6')")!="true")throw new Exception("Companion review");
                await core.ExecuteScriptAsync("document.querySelector('#onlineJump').click();document.querySelector('#pickProxy').click()");
                await Task.Delay(450);
                using(var image=File.Create(Path.Combine(root,"connect.png")))
                    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,image);
                await core.ExecuteScriptAsync("showView('overview')");
                await core.ExecuteScriptAsync("document.querySelector('#setupDesk').click();document.querySelector('#loadLocal').click()");
                await Task.Delay(1200);
                if(await core.ExecuteScriptAsync("!document.querySelector('#sampleLens').disabled")=="true"){
                    await core.ExecuteScriptAsync("document.querySelector('#permission').open=false;document.querySelector('#studyKind').click();window.scrollTo(0,0)");
                    await Task.Delay(400);
                    using(var image=File.Create(Path.Combine(root,"market.png")))
                        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,image);
                }
                info+=await core.ExecuteScriptAsync("document.querySelector('#sampleStatus').textContent");
                await core.ExecuteScriptAsync("document.querySelector('#unload').click();document.querySelector('#demoNow').click()");

                for(int i=0;i<50;i++){
                    await Task.Delay(200);
                    if(await core.ExecuteScriptAsync("!!document.querySelector('#baseEdge strong')")=="true"){
                        await core.ExecuteScriptAsync("document.querySelector('#joint').click()");
                        for(int j=0;j<50;j++){
                            await Task.Delay(200);
                            if(await core.ExecuteScriptAsync("document.querySelectorAll('#matrix td').length===24")=="true")break;
                        }
                        ClientSize=new Size(768,760);
                        await Task.Delay(500);
                        var test=await core.ExecuteScriptAsync("document.documentElement.scrollWidth<=innerWidth && document.querySelectorAll('#matrix td').length===24 && !!crypto.subtle && document.querySelector('#displayZone').value==='America/Toronto' && JSON.parse(localStorage.getItem('guide.mode'))==='simple'");
                        if(test!="true")throw new Exception("Window, joint or storage test failed "+await core.ExecuteScriptAsync("document.querySelector('#edgeStatus').textContent"));
                        await core.ExecuteScriptAsync("const m=document.querySelector('#mode');m.value='advanced';m.dispatchEvent(new Event('change'));document.querySelector('#edgePanel').scrollIntoView()");
                        await Task.Delay(450);
                        if(await core.ExecuteScriptAsync("!!document.querySelector('#edgePanel').getClientRects().length && !!document.querySelector('#tableEdge button')")!="true")throw new Exception("Advanced failed");
                        await core.ExecuteScriptAsync("import('./assets/backup.mjs').then(async b=>{const key=crypto.randomUUID(),data=await b.readBackup(await b.protect(await b.snapshot(),key),key);await b.merge(data);window.transferOK=data.records.guided.reports.length>0}).catch(e=>window.transferError=e.message)");
                        for(int j=0;j<45;j++){
                            await Task.Delay(150);
                            if(await core.ExecuteScriptAsync("!!window.transferOK")=="true")break;
                        }
                        if(await core.ExecuteScriptAsync("!!window.transferOK")!="true")throw new Exception("Archive failed "+await core.ExecuteScriptAsync("window.transferError"));
                        core.Reload();
                        for(int j=0;j<50;j++){
                            await Task.Delay(150);
                            if(await core.ExecuteScriptAsync("document.querySelector('#mode')?.value==='advanced'&&!!document.querySelector('#baseEdge strong')")=="true")break;
                        }
                        if(await core.ExecuteScriptAsync("document.querySelector('#mode')?.value==='advanced'&&!!document.querySelector('#baseEdge strong')")!="true")throw new Exception("Reload failed");
                        File.WriteAllText(Path.Combine(root,"review.txt"),info+" research ready, joint tested in both modes, encrypted round trip and reload");
                        Close();return;
                    }
                }
                throw new Exception(info+" "+await core.ExecuteScriptAsync("document.body.innerText.slice(0,700)"));
            } catch(Exception ex){
                Environment.ExitCode=1;
                if(review)File.WriteAllText(Path.Combine(root,"review.txt"),ex.ToString());
                else MessageBox.Show("Check that Microsoft Edge WebView2 Runtime is installed and the application folder is intact.\n"+ex.Message,Text);
                Close();
            }
        };
    }
}
