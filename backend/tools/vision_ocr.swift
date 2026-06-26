import Foundation
import Vision
import ImageIO

if CommandLine.arguments.count < 2 {
    fputs("Usage: vision_ocr <image-path>\n", stderr)
    exit(2)
}

let imageURL = URL(fileURLWithPath: CommandLine.arguments[1])
guard
    let source = CGImageSourceCreateWithURL(imageURL as CFURL, nil),
    let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
else {
    fputs("Unable to read image\n", stderr)
    exit(3)
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
request.recognitionLanguages = ["fr-FR", "en-US"]
request.minimumTextHeight = 0.01

let handler = VNImageRequestHandler(cgImage: image, options: [:])

do {
    try handler.perform([request])
    let text = (request.results ?? [])
        .compactMap { $0.topCandidates(1).first?.string }
        .joined(separator: "\n")
    print(text)
} catch {
    fputs("Vision OCR failed\n", stderr)
    exit(4)
}
