$MenuFile=$env:CAFE_MENU_FILE
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
if($MenuFile.EndsWith('.xlsx')){
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $book=[System.IO.Compression.ZipFile]::OpenRead($MenuFile)
    function ReadXmlPart($name){
        $part=$book.GetEntry($name)
        if(!$part){return}
        if($part.Length -gt 4194304){throw 'Sheet too large'}
        $settings=New-Object System.Xml.XmlReaderSettings
        $settings.DtdProcessing='Prohibit'
        $settings.XmlResolver=$null
        $stream=$part.Open()
        try{
            $reader=[System.Xml.XmlReader]::Create($stream,$settings)
            $doc=New-Object System.Xml.XmlDocument
            $doc.XmlResolver=$null
            $doc.Load($reader)
            return $doc
        }finally{$stream.Dispose()}
    }
    try{
        $table=ReadXmlPart 'xl/sharedStrings.xml'
        $strings=@(if($table){foreach($item in $table.sst.si){$item.InnerText}})
        $sheet=ReadXmlPart 'xl/worksheets/sheet1.xml'
        foreach($row in $sheet.worksheet.sheetData.row | Select-Object -First 101){
            $cells=foreach($cell in $row.c){
                if($cell.t -eq 's'){$strings[[int]$cell.v]}
                elseif($cell.t -eq 'inlineStr'){$cell.is.InnerText}
                else{$cell.v}
            }
            $cells -join " | "
        }
    }finally{$book.Dispose()}
    exit
}
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime]
[void][Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics,ContentType=WindowsRuntime]
$convert=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1'} | Select-Object -First 1
function AwaitResult($op,$type){
    $task=$convert.MakeGenericMethod($type).Invoke($null,@($op))
    $task.GetAwaiter().GetResult()
}
$file=AwaitResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($MenuFile)) ([Windows.Storage.StorageFile])
$stream=AwaitResult ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
try{
    $decoder=AwaitResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    if($decoder.PixelWidth -gt 4096 -or $decoder.PixelHeight -gt 4096){throw 'Too large'}
    $bitmap=AwaitResult ($decoder.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8,[Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied)) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $ocr=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
    $result=AwaitResult ($ocr.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    foreach($line in $result.Lines){$line.Text}
}finally{$stream.Dispose()}
