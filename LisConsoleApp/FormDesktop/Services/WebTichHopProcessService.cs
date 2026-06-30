using System;
using System.Diagnostics;
using System.IO;
using System.Text;

namespace FormDesktop.Services
{
    public class WebTichHopProcessService : IDisposable
    {
        private Process _process;
        private bool _disposed;

        public bool IsRunning => _process != null && !_process.HasExited;

        public Process StartOrAttach(string exePath, Action<string> onOutput, Action<string> onError, Action onExited)
        {
            if (!File.Exists(exePath)) return null;

            string procName = Path.GetFileNameWithoutExtension(exePath);
            var existing = Process.GetProcessesByName(procName);
            bool isNew = existing.Length == 0;
            _process = isNew ? CreateProcess(exePath) : existing[0];

            RegisterEvents(_process, isNew, onOutput, onError, onExited);

            if (isNew)
            {
                _process.Start();
                _process.BeginOutputReadLine();
                _process.BeginErrorReadLine();
            }

            return _process;
        }

        private Process CreateProcess(string exePath)
        {
            var psi = new ProcessStartInfo
            {
                FileName = exePath,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true,
                StandardErrorEncoding = Encoding.UTF8,
                StandardOutputEncoding = Encoding.UTF8,
                WorkingDirectory = Path.GetDirectoryName(exePath)
            };
            return new Process { StartInfo = psi, EnableRaisingEvents = true };
        }

        private void RegisterEvents(Process process, bool redirectOutput,
            Action<string> onOutput, Action<string> onError, Action onExited)
        {
            process.EnableRaisingEvents = true;
            process.Exited += (s, e) => onExited?.Invoke();

            if (redirectOutput)
            {
                process.OutputDataReceived += (s, e) => { if (e.Data != null) onOutput?.Invoke(e.Data); };
                process.ErrorDataReceived += (s, e) => { if (e.Data != null) onError?.Invoke(e.Data); };
            }
        }

        public void Close()
        {
            if (_process != null && !_process.HasExited)
            {
                _process.Kill();
                _process.Dispose();
                _process = null;
            }
        }

        public void Dispose()
        {
            if (_disposed) return;
            try { Close(); } catch { }
            _disposed = true;
        }
    }
}
