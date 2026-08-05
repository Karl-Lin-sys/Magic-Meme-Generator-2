import React, { useState, useRef, useEffect } from 'react';
import { Upload, Wand2, Download, Image as ImageIcon, Sparkles, Loader2 } from 'lucide-react';

const TEMPLATES = [
  { id: '1', url: 'https://picsum.photos/seed/meme_cat/800/800' },
  { id: '2', url: 'https://picsum.photos/seed/meme_dog/800/800' },
  { id: '3', url: 'https://picsum.photos/seed/meme_office/800/800' },
  { id: '4', url: 'https://picsum.photos/seed/meme_brain/800/800' },
];

export default function App() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');
  const [captions, setCaptions] = useState<string[]>([]);
  const [isLoadingMagic, setIsLoadingMagic] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [generatePrompt, setGeneratePrompt] = useState('');
  const [activeTab, setActiveTab] = useState<'upload' | 'generate' | 'templates'>('upload');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImageSrc(event.target?.result as string);
        setCaptions([]);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerateImage = async () => {
    if (!generatePrompt.trim()) return;
    setIsGeneratingImage(true);
    setCaptions([]);
    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: generatePrompt }),
      });
      const data = await response.json();
      if (data.imageUrl) {
        setImageSrc(data.imageUrl);
      }
    } catch (error) {
      console.error('Error generating image:', error);
      alert('Failed to generate image. Please try again.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleMagicCaption = async () => {
    if (!imageSrc) return;
    setIsLoadingMagic(true);
    try {
      // In a real app, if the imageSrc is an external URL, we'd need to fetch it and convert to base64
      // or handle CORS properly. For simplicity, we assume we can pass the URL or base64 directly to our backend.
      // We will proxy external URLs through our own API if needed, or we just pass the URL/base64 to backend.
      // If it's a URL (picsum), let's fetch it as a blob first to get base64.
      
      let base64Data = imageSrc;
      if (imageSrc.startsWith('http')) {
        const response = await fetch(imageSrc);
        const blob = await response.blob();
        base64Data = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
      }

      const response = await fetch('/api/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Data }),
      });
      const data = await response.json();
      if (data.captions && data.captions.length > 0) {
        setCaptions(data.captions);
      }
    } catch (error) {
      console.error('Error with Magic Caption:', error);
      alert('Failed to generate captions. Please try again.');
    } finally {
      setIsLoadingMagic(false);
    }
  };

  const selectCaption = (caption: string) => {
    // Attempt to smartly split the caption into top and bottom text if there is a natural break (like a hyphen, colon, or just halfway)
    // Or just put it all in the bottom text.
    if (caption.includes('-')) {
      const parts = caption.split('-');
      setTopText(parts[0].trim());
      setBottomText(parts.slice(1).join('-').trim());
    } else if (caption.length > 30) {
      const mid = Math.floor(caption.length / 2);
      const splitIndex = caption.indexOf(' ', mid);
      if (splitIndex !== -1) {
        setTopText(caption.substring(0, splitIndex).trim());
        setBottomText(caption.substring(splitIndex).trim());
      } else {
        setTopText('');
        setBottomText(caption);
      }
    } else {
      setTopText('');
      setBottomText(caption);
    }
  };

  const exportMeme = () => {
    if (!imageSrc || !imageRef.current || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = imageRef.current;
    
    if (!ctx) return;

    // Set canvas dimensions to match image natural size
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    // Draw Image
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Setup Text Rendering
    const fontSize = Math.floor(canvas.height / 10);
    ctx.font = `900 ${fontSize}px Impact, sans-serif`;
    ctx.fillStyle = 'white';
    ctx.strokeStyle = 'black';
    ctx.lineWidth = Math.floor(fontSize / 15);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';

    const drawText = (text: string, y: number) => {
      if (!text) return;
      const x = canvas.width / 2;
      // Handle word wrap roughly
      const maxWidth = canvas.width * 0.9;
      const words = text.toUpperCase().split(' ');
      let line = '';
      const lines = [];

      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          lines.push(line);
          line = words[n] + ' ';
        } else {
          line = testLine;
        }
      }
      lines.push(line);

      let currentY = y;
      if (y > canvas.height / 2) {
        // If bottom text, draw upwards so it ends near the bottom edge
        currentY = y - (lines.length - 1) * fontSize * 1.1;
      }

      for (let i = 0; i < lines.length; i++) {
        ctx.strokeText(lines[i], x, currentY);
        ctx.fillText(lines[i], x, currentY);
        currentY += fontSize * 1.1;
      }
    };

    drawText(topText, fontSize * 1.2);
    drawText(bottomText, canvas.height - fontSize * 0.5);

    // Download
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = 'magic-meme.png';
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 font-sans selection:bg-purple-500/30">
      <header className="bg-neutral-950 border-b border-neutral-800 p-4 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          <div className="bg-purple-600 p-2 rounded-lg">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">Magic Meme Generator</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 lg:p-8 flex flex-col lg:flex-row gap-8 items-start">
        {/* Left Column: Editor View */}
        <div className="w-full lg:w-2/3 space-y-6">
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl relative min-h-[400px] flex items-center justify-center">
            {imageSrc ? (
              <div className="relative w-full h-full group flex justify-center bg-black">
                {/* Image rendering with crossOrigin for external templates */}
                <img 
                  ref={imageRef} 
                  src={imageSrc} 
                  alt="Meme background" 
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] object-contain w-auto mx-auto" 
                />
                
                {/* Text Overlays for preview */}
                <div className="absolute inset-0 flex flex-col justify-between p-6 pointer-events-none">
                  <h2 
                    className="text-center font-black uppercase text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]"
                    style={{ WebkitTextStroke: '2px black', fontSize: 'clamp(2rem, 6vw, 4rem)', lineHeight: '1.1' }}
                  >
                    {topText}
                  </h2>
                  <h2 
                    className="text-center font-black uppercase text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]"
                    style={{ WebkitTextStroke: '2px black', fontSize: 'clamp(2rem, 6vw, 4rem)', lineHeight: '1.1' }}
                  >
                    {bottomText}
                  </h2>
                </div>
              </div>
            ) : (
              <div className="text-center p-12 flex flex-col items-center justify-center text-neutral-500">
                <ImageIcon className="w-16 h-16 mb-4 opacity-50" />
                <p className="text-lg">Select or upload an image to start</p>
              </div>
            )}
            
            {/* Hidden canvas for export */}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {/* Magic Captions Section */}
          {imageSrc && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Wand2 className="w-5 h-5 text-purple-400" />
                    Magic Captions
                  </h3>
                  <p className="text-sm text-neutral-400">Let AI analyze your image and write jokes.</p>
                </div>
                <button
                  onClick={handleMagicCaption}
                  disabled={isLoadingMagic}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  {isLoadingMagic ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {isLoadingMagic ? 'Analyzing...' : 'Generate Captions'}
                </button>
              </div>

              {captions.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                  {captions.map((caption, idx) => (
                    <button
                      key={idx}
                      onClick={() => selectCaption(caption)}
                      className="p-3 text-left bg-neutral-950 border border-neutral-800 hover:border-purple-500 hover:bg-neutral-900 transition-colors rounded-xl text-sm leading-relaxed"
                    >
                      "{caption}"
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Controls */}
        <div className="w-full lg:w-1/3 flex flex-col gap-6">
          {/* Source Selection */}
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-neutral-400 uppercase tracking-wider mb-4">Image Source</h3>
            
            <div className="flex p-1 bg-neutral-900 rounded-xl mb-6">
              {(['upload', 'generate', 'templates'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg capitalize transition-colors ${
                    activeTab === tab ? 'bg-neutral-800 text-white shadow' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {activeTab === 'upload' && (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-neutral-700 hover:border-purple-500 rounded-xl p-8 cursor-pointer transition-colors group">
                <Upload className="w-8 h-8 text-neutral-500 group-hover:text-purple-400 mb-3" />
                <span className="text-sm font-medium text-neutral-300 group-hover:text-white">Click to upload image</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              </label>
            )}

            {activeTab === 'generate' && (
              <div className="space-y-4">
                <textarea
                  placeholder="Describe an image to generate... e.g. A cat wearing a tuxedo at a casino"
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-4 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-purple-500 resize-none h-28"
                  value={generatePrompt}
                  onChange={(e) => setGeneratePrompt(e.target.value)}
                />
                <button
                  onClick={handleGenerateImage}
                  disabled={isGeneratingImage || !generatePrompt.trim()}
                  className="w-full py-3 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {isGeneratingImage ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />}
                  {isGeneratingImage ? 'Generating...' : 'Generate with AI'}
                </button>
              </div>
            )}

            {activeTab === 'templates' && (
              <div className="grid grid-cols-2 gap-3">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => {
                      setImageSrc(tpl.url);
                      setCaptions([]);
                    }}
                    className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                      imageSrc === tpl.url ? 'border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]' : 'border-transparent hover:border-neutral-700'
                    }`}
                  >
                    <img src={tpl.url} alt="Template" className="w-full aspect-square object-cover" crossOrigin="anonymous" referrerPolicy="no-referrer" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Text Editor */}
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-neutral-400 uppercase tracking-wider mb-4">Edit Text</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5 uppercase">Top Text</label>
                <input
                  type="text"
                  value={topText}
                  onChange={(e) => setTopText(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white placeholder-neutral-600 focus:outline-none focus:border-purple-500 transition-colors"
                  placeholder="e.g. WHEN YOU REALIZE..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5 uppercase">Bottom Text</label>
                <input
                  type="text"
                  value={bottomText}
                  onChange={(e) => setBottomText(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white placeholder-neutral-600 focus:outline-none focus:border-purple-500 transition-colors"
                  placeholder="e.g. IT'S ONLY MONDAY"
                />
              </div>
            </div>

            <button
              onClick={exportMeme}
              disabled={!imageSrc}
              className="w-full mt-6 py-3.5 bg-white text-black hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xl"
            >
              <Download className="w-5 h-5" />
              Download Meme
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
