using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace WebTichHop.Services.Decoders
{
    /// <summary>
    /// Tự động phát hiện tất cả các lớp cài đặt IResultDecoder trong assembly hiện tại.
    /// Chỉ cần thêm file decoder mới (có constructor không tham số) là sẽ được nạp.
    /// </summary>
    public static class DecoderRegistry
    {
        public static IEnumerable<IResultDecoder> GetAllDecoders()
        {
            var asm = Assembly.GetExecutingAssembly();
            var types = asm.GetTypes()
                .Where(t => !t.IsAbstract && !t.IsInterface && typeof(IResultDecoder).IsAssignableFrom(t))
                .ToList();

            foreach (var t in types)
            {
                IResultDecoder instance = null;
                try
                {
                    instance = (IResultDecoder)Activator.CreateInstance(t);
                }
                catch
                {
                    // bỏ qua các decoder không có ctor không tham số
                }
                if (instance != null) yield return instance;
            }
        }
    }
}
