using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace CRMReact.Server.Services
{
    public static class CsvExportHelper
    {
        public static byte[] ToCsvBytes<T>(IEnumerable<T> rows, params (string Header, Func<T, object?> Selector)[] columns)
        {
            var sb = new StringBuilder();

            for (int i = 0; i < columns.Length; i++)
            {
                if (i > 0) sb.Append(',');
                sb.Append(Escape(columns[i].Header));
            }
            sb.AppendLine();

            foreach (var row in rows)
            {
                for (int i = 0; i < columns.Length; i++)
                {
                    if (i > 0) sb.Append(',');
                    var value = columns[i].Selector(row);
                    string formatted = value switch
                    {
                        null => string.Empty,
                        DateTime dt => dt.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                        decimal d => d.ToString(CultureInfo.InvariantCulture),
                        _ => value.ToString() ?? string.Empty
                    };
                    sb.Append(Escape(formatted));
                }
                sb.AppendLine();
            }

            return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        }

        private static string Escape(string value)
        {
            if (!string.IsNullOrEmpty(value))
            {
                char first = value[0];
                if ((first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r')
                    && !decimal.TryParse(value, NumberStyles.Number, CultureInfo.InvariantCulture, out _))
                {
                    value = "'" + value;
                }
            }

            if (value.Contains(',') || value.Contains('"') || value.Contains('\n') || value.Contains('\r'))
            {
                return $"\"{value.Replace("\"", "\"\"")}\"";
            }
            return value;
        }
    }
}
