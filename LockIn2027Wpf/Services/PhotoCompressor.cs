using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

namespace LockIn2027Wpf.Services;

public record CompressedPhotoResult(
    string SavedPath,
    long OriginalBytes,
    long CompressedBytes,
    int Width,
    int Height)
{
    public int SavedPercent => OriginalBytes <= 0
        ? 0
        : Math.Max(0, (int)Math.Round((1.0 - (double)CompressedBytes / OriginalBytes) * 100));

    public static string FormatBytes(long bytes)
    {
        if (bytes < 1024) return $"{bytes} B";
        double kb = bytes / 1024.0;
        if (kb < 1024) return $"{kb:0} KB";
        return $"{kb / 1024.0:0.00} MB";
    }
}

/// <summary>
/// Full-frame high-quality client-side compressor (zero cropping!).
/// Fixes smartphone EXIF orientation, scales the entire image proportionally
/// so its longest side is at most 720px, and encodes JPEG at quality 78 (~45-85KB).
/// </summary>
public static class PhotoCompressor
{
    public static CompressedPhotoResult CompressAndSave(
        string sourceFilePath,
        string outputDirectory,
        int maxDimension = 720,
        long jpegQuality = 78,
        RectangleF? normalizedCrop = null)
    {
        Directory.CreateDirectory(outputDirectory);
        long originalBytes = new FileInfo(sourceFilePath).Length;

        using var src = Image.FromFile(sourceFilePath);
        NormalizeExifOrientation(src);

        // Compute source crop rectangle from normalized [0..1] coordinates (or full image)
        int cropX = 0, cropY = 0, cropW = src.Width, cropH = src.Height;
        if (normalizedCrop.HasValue)
        {
            var nc = normalizedCrop.Value;
            cropX = Math.Clamp((int)Math.Round(nc.X * src.Width), 0, Math.Max(0, src.Width - 1));
            cropY = Math.Clamp((int)Math.Round(nc.Y * src.Height), 0, Math.Max(0, src.Height - 1));
            cropW = Math.Clamp((int)Math.Round(nc.Width * src.Width), 1, src.Width - cropX);
            cropH = Math.Clamp((int)Math.Round(nc.Height * src.Height), 1, src.Height - cropY);
        }

        double scale = 1.0;
        int longest = Math.Max(cropW, cropH);
        if (longest > maxDimension)
        {
            scale = (double)maxDimension / longest;
        }

        int targetW = Math.Max(1, (int)Math.Round(cropW * scale));
        int targetH = Math.Max(1, (int)Math.Round(cropH * scale));

        using var dest = new Bitmap(targetW, targetH, PixelFormat.Format24bppRgb);
        dest.SetResolution(96, 96);

        using (var g = Graphics.FromImage(dest))
        {
            g.Clear(Color.White);
            g.CompositingQuality = CompositingQuality.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;

            g.DrawImage(
                src,
                new Rectangle(0, 0, targetW, targetH),
                new Rectangle(cropX, cropY, cropW, cropH),
                GraphicsUnit.Pixel);
        }

        string fileName = $"ver_{DateTime.Now:yyyyMMdd_HHmmss}_{Guid.NewGuid().ToString("N")[..6]}.jpg";
        string outputPath = Path.Combine(outputDirectory, fileName);

        var jpegCodec = ImageCodecInfo.GetImageEncoders().First(c => c.MimeType == "image/jpeg");
        using var encParams = new EncoderParameters(1);
        encParams.Param[0] = new EncoderParameter(Encoder.Quality, jpegQuality);
        dest.Save(outputPath, jpegCodec, encParams);

        long compressedBytes = new FileInfo(outputPath).Length;
        return new CompressedPhotoResult(
            outputPath,
            originalBytes,
            compressedBytes,
            targetW,
            targetH);
    }

    private static void NormalizeExifOrientation(Image img)
    {
        const int ExifOrientationId = 0x0112;
        if (!img.PropertyIdList.Contains(ExifOrientationId)) return;

        var prop = img.GetPropertyItem(ExifOrientationId);
        if (prop?.Value == null || prop.Value.Length < 2) return;

        ushort orientation = BitConverter.ToUInt16(prop.Value, 0);
        RotateFlipType flip = orientation switch
        {
            2 => RotateFlipType.RotateNoneFlipX,
            3 => RotateFlipType.Rotate180FlipNone,
            4 => RotateFlipType.Rotate180FlipX,
            5 => RotateFlipType.Rotate90FlipX,
            6 => RotateFlipType.Rotate90FlipNone,
            7 => RotateFlipType.Rotate270FlipX,
            8 => RotateFlipType.Rotate270FlipNone,
            _ => RotateFlipType.RotateNoneFlipNone
        };

        if (flip != RotateFlipType.RotateNoneFlipNone)
        {
            img.RotateFlip(flip);
            img.RemovePropertyItem(ExifOrientationId);
        }
    }
}
