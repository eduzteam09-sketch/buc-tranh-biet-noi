// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import { Mic, Play, Star, Image as ImageIcon, CheckCircle, RefreshCcw } from 'lucide-react';

// --- CẤU HÌNH DỮ LIỆU BÀI HỌC ---
const LEVELS = [
  {
    id: 1,
    title: "Bạn nhỏ chăm ngoan",
    // Ảnh bạn nhỏ tưới cây trong vườn
    image: "https://trongraudothi.com/Uploads/rausach/rausach/avata/img/20150527095855tuoinuoc.JPG",
    prompts: [
      { type: "Ai?", question: "Bé nhìn xem, trong bức tranh có ai nhỉ?", keywords: ["bạn nhỏ", "em bé", "cậu bé", "cô bé", "người", "bé"], correctPhrase: "Bạn nhỏ" },
      { type: "Làm gì?", question: "Đúng rồi! Bạn nhỏ đang làm gì thế?", keywords: ["tưới", "chăm", "trồng", "cầm bình", "nước"], correctPhrase: "đang tưới cây" },
      { type: "Ở đâu?", question: "Bạn nhỏ đang tưới cây ở đâu nhỉ?", keywords: ["vườn", "sân", "nhà", "ngoài", "đất"], correctPhrase: "trong vườn" },
      { type: "Vì sao?", question: "Theo em, vì sao bạn lại tưới cây?", keywords: ["mau lớn", "sống", "xanh", "đẹp", "khát", "tốt"], correctPhrase: "vì muốn cây mau lớn" },
      { type: "Cảm xúc?", question: "Nhìn mặt bạn ấy, em đoán bạn đang cảm thấy thế nào?", keywords: ["vui", "thích", "hạnh phúc", "cười", "tươi"], correctPhrase: "và cảm thấy rất vui" }
    ],
    fullSentence: "Bạn nhỏ đang tưới cây trong vườn vì muốn cây mau lớn và cảm thấy rất vui."
  },
  {
    id: 2,
    title: "Chuyến phiêu lưu qua trang sách",
    // Ảnh bạn nhỏ say sưa đọc sách
    image: "https://bqn.1cdn.vn/2025/10/21/bach-duong-3.jpg",
    prompts: [
      { type: "Ai?", question: "Bé nhìn xem, ai đang cầm cuốn sách thế nhỉ?", keywords: ["bạn nhỏ", "cậu bé", "cô bé", "em bé", "người", "bé"], correctPhrase: "Bạn nhỏ" },
      { type: "Làm gì?", question: "Bạn nhỏ đang say sưa làm gì vậy?", keywords: ["đọc", "xem", "truyện", "sách", "học"], correctPhrase: "đang đọc sách" },
      { type: "Ở đâu?", question: "Bạn ấy đang ngồi đọc sách ở đâu?", keywords: ["phòng", "nhà", "thư viện", "ghế", "giường", "bàn"], correctPhrase: "trong phòng" },
      { type: "Vì sao?", question: "Vì sao bạn nhỏ lại chăm chú đọc sách như vậy?", keywords: ["hay", "thích", "vui", "thú vị", "khám phá", "nhiều tranh"], correctPhrase: "vì quyển sách rất hay" },
      { type: "Cảm xúc?", question: "Khi đọc được câu chuyện hay, bạn ấy cảm thấy thế nào?", keywords: ["vui", "thích", "hào hứng", "say sưa", "tuyệt"], correctPhrase: "và cảm thấy rất thích thú" }
    ],
    fullSentence: "Bạn nhỏ đang đọc sách trong phòng vì quyển sách rất hay và cảm thấy rất thích thú."
  }
];

// Mã màu cho từng loại mảnh ghép
const COLORS = ["bg-blue-500", "bg-rose-500", "bg-emerald-500", "bg-amber-500", "bg-purple-500"];

export default function TalkingPictureGame() {
  const [phase, setPhase] = useState('intro'); // intro, playing, summary
  const [levelIndex, setLevelIndex] = useState(0);
  const [promptIndex, setPromptIndex] = useState(0);
  const [filledParts, setFilledParts] = useState([]);
  const [isGeneralPhase, setIsGeneralPhase] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [micGranted, setMicGranted] = useState(false);
  
  const recognitionRef = useRef(null);
  const audioRef = useRef(null);

  // --- HỆ THỐNG GIỌNG NÓI AI (GOOGLE TTS) ---
  const speakText = (text, callback) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=vi&client=tw-ob`;
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.play().catch(e => console.log("Audio play failed", e));
    if (callback) {
      audio.onended = callback;
    }
  };

  // Tự động chèn meta tag ẩn danh để Google TTS hoạt động mượt
  useEffect(() => {
    let meta = document.querySelector('meta[name="referrer"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'referrer';
      meta.content = 'no-referrer';
      document.head.appendChild(meta);
    }
  }, []);

  // Khởi tạo Speech Recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window) {
      const SpeechRecognition = window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'vi-VN';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
           speakText("Trình duyệt chưa được cấp quyền Micro. Ba mẹ hãy mở quyền cho bé nhé!");
        } else if (event.error === 'no-speech') {
          speakText("Cô Cún chưa nghe rõ. Em bấm Micro và nói to lên nhé!");
        }
      };

      recognition.onresult = (event) => {
        const currentTranscript = event.results[0][0].transcript.toLowerCase();
        setTranscript(currentTranscript);
        evaluateAnswer(currentTranscript);
      };

      recognitionRef.current = recognition;
    }
  }, [promptIndex, filledParts, isGeneralPhase, levelIndex]);

  // --- LOGIC GAME ---
  const handleStart = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      setMicGranted(true);
      setErrorMsg("");
      setPhase('playing');
      startGame(0);
    } catch (err) {
      setErrorMsg("Vui lòng cấp quyền Micro để bé bắt đầu học nhé!");
    }
  };

  const startGame = (index) => {
    setLevelIndex(index);
    setPromptIndex(0);
    setFilledParts(Array(LEVELS[index].prompts.length).fill(null));
    setTranscript('');
    setIsGeneralPhase(true);
    setTimeout(() => {
      speakText("Bé hãy quan sát bức tranh và kể cho cô Cún nghe bé thấy gì nhé!");
    }, 500);
  };

  const evaluateAnswer = (text) => {
    const currentLevel = LEVELS[levelIndex];
    let newFilledParts = [...filledParts];
    if (newFilledParts.length === 0) newFilledParts = Array(currentLevel.prompts.length).fill(null);
    let advancedMatched = false;
    let matchCount = 0;

    for (let i = 0; i < currentLevel.prompts.length; i++) {
      if (!newFilledParts[i]) {
        const prompt = currentLevel.prompts[i];
        const isMatch = prompt.keywords.some(kw => text.includes(kw));
        
        if (isMatch) {
          newFilledParts[i] = prompt.correctPhrase;
          advancedMatched = true;
          matchCount++;
        }
      }
    }

    if (advancedMatched) {
      setFilledParts(newFilledParts);
      
      const nextUnanswered = newFilledParts.findIndex(part => !part);
      
      if (nextUnanswered === -1) {
        setPromptIndex(currentLevel.prompts.length);
        handleLevelComplete(currentLevel);
      } else {
        setPromptIndex(nextUnanswered);
        setIsGeneralPhase(false);
        const prefix = matchCount > 1 
            ? "Bé nói giỏi quá! Nhưng cô Cún vẫn muốn biết thêm, " 
            : "Đúng rồi! Vậy bé cho cô biết, ";
        speakText(prefix + currentLevel.prompts[nextUnanswered].question);
      }
    } else {
      if (isGeneralPhase) {
        setIsGeneralPhase(false);
        setPromptIndex(0);
        speakText("Cô Cún chưa nghe rõ ý bé. Mình cùng đi từng bước nhé! " + currentLevel.prompts[0].question);
      } else {
        speakText(`Cô nghe thấy em nói là "${text}". Nhưng chưa đúng ý cô rồi. ` + currentLevel.prompts[promptIndex].question);
      }
    }
  };

  const handleLevelComplete = (level) => {
    speakText("Tuyệt vời! Em đã hoàn thành bức tranh. Nghe cô đọc lại cả câu nhé! " + level.fullSentence, () => {
      setTimeout(() => {
        if (levelIndex + 1 < LEVELS.length) {
          startGame(levelIndex + 1);
        } else {
          setPhase('summary');
          speakText("Chúc mừng bé đã xuất sắc vượt qua tất cả thử thách kể chuyện!");
        }
      }, 2000);
    });
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setTranscript('');
      recognitionRef.current?.start();
    }
  };

  // --- GIAO DIỆN ---
  if (phase === 'intro') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-purple-50 to-pink-100 flex items-center justify-center p-4 font-sans">
        <div className="max-w-2xl w-full bg-white/80 backdrop-blur-xl rounded-3xl p-8 shadow-2xl text-center border border-white/50">
          <div className="text-6xl mb-6">🖼️</div>
          <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-500 mb-4">
            Bức Tranh Biết Nói
          </h1>
          <p className="text-xl text-slate-600 mb-8 font-medium">
            Cùng Cô Cún quan sát tranh và tập kể chuyện thành câu dài thật hay nhé!
          </p>
          
          {errorMsg && (
            <div className="mb-6 inline-block bg-rose-100 text-rose-700 px-4 py-2 rounded-lg font-medium border border-rose-200">
              {errorMsg}
            </div>
          )}

          <button 
            onClick={handleStart}
            className="w-full sm:w-auto bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold py-4 px-12 rounded-2xl shadow-lg shadow-emerald-200 transform transition active:scale-95 text-xl block mx-auto"
          >
            🎤 Cấp quyền Micro & Bắt Đầu
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-100 via-orange-50 to-yellow-100 flex items-center justify-center p-4 font-sans">
        <div className="max-w-2xl w-full bg-white/90 backdrop-blur-xl rounded-3xl p-8 shadow-2xl text-center border border-white/50 relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none flex justify-around opacity-50">
            <div className="text-4xl animate-bounce" style={{animationDelay: '0.1s'}}>🌟</div>
            <div className="text-4xl animate-bounce" style={{animationDelay: '0.3s'}}>🎆</div>
            <div className="text-4xl animate-bounce" style={{animationDelay: '0.2s'}}>🏆</div>
          </div>

          <h2 className="text-5xl font-black text-amber-500 mb-6 relative z-10">Xuất Sắc!</h2>
          <p className="text-2xl text-slate-700 mb-8 relative z-10">
            Bé đã biết quan sát và kể chuyện bằng câu dài rất giỏi!
          </p>
          <button 
            onClick={() => startGame(0)}
            className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white font-bold py-4 px-10 rounded-2xl shadow-lg transform transition active:scale-95 text-xl flex items-center justify-center mx-auto relative z-10"
          >
            <RefreshCcw className="mr-2" /> Chơi Lại Từ Đầu
          </button>
        </div>
      </div>
    );
  }

  const currentLevel = LEVELS[levelIndex];
  const isCompleted = promptIndex >= currentLevel.prompts.length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans pb-32">
      <div className="max-w-3xl mx-auto w-full p-4 md:p-6 flex flex-col gap-6">
        
        <div className="bg-white rounded-2xl p-4 text-slate-800 flex justify-between items-center shadow-sm border border-slate-200">
          <div className="font-bold text-indigo-600 bg-indigo-50 px-4 py-1.5 rounded-full text-sm md:text-base">
            Bức tranh {levelIndex + 1} / {LEVELS.length}
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-center">{currentLevel.title}</h2>
          <Star className="text-yellow-400 fill-yellow-400 w-8 h-8 drop-shadow-sm shrink-0" />
        </div>

        <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex flex-col md:flex-row gap-6 items-center">
          <div className="w-full md:w-1/2 aspect-video rounded-2xl overflow-hidden shadow-inner bg-slate-200 border-4 border-slate-50 relative shrink-0">
            <img 
              src={currentLevel.image} 
              alt="Hình minh họa" 
              className="w-full h-full object-cover"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
          </div>
          
          <div className="w-full md:w-1/2 flex flex-col">
            <div className="bg-indigo-50 rounded-2xl p-5 border border-indigo-100 relative mt-4 md:mt-0">
              <div className="absolute -top-4 -left-2 bg-white rounded-full p-1.5 shadow-sm border border-indigo-100">
                <span className="text-3xl block leading-none">🐶</span>
              </div>
              <p className="text-lg text-indigo-900 font-medium ml-8 mt-1">
                {isCompleted 
                  ? "Tuyệt vời! Cùng nghe lại câu chuyện hoàn chỉnh nhé!"
                  : isGeneralPhase
                    ? "Bé hãy quan sát bức tranh và kể cho cô nghe bé thấy gì nhé!"
                    : currentLevel.prompts[promptIndex]?.question}
              </p>
              <button 
                onClick={() => speakText(isCompleted ? currentLevel.fullSentence : (isGeneralPhase ? "Bé hãy quan sát bức tranh và kể cho cô nghe bé thấy gì nhé!" : currentLevel.prompts[promptIndex]?.question))}
                className="absolute right-3 top-3 p-2 bg-white rounded-full text-indigo-500 shadow-sm hover:bg-indigo-100 transition"
              >
                <Play size={18} className="fill-current" />
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-slate-100">
          <h3 className="text-center font-bold text-slate-400 uppercase tracking-widest text-sm mb-4">
            Đoàn Tàu Kể Chuyện
          </h3>
          <div className="flex flex-wrap justify-center gap-2 md:gap-3">
            {currentLevel.prompts.map((prompt, idx) => {
              const isFilled = !!filledParts[idx];
              const isActive = !isGeneralPhase && idx === promptIndex && !isCompleted;
              const colorClass = COLORS[idx % COLORS.length];

              return (
                <div 
                  key={idx}
                  className={`flex items-center rounded-xl p-2 md:p-3 border-2 transition-all duration-300 ${
                    isFilled 
                      ? `${colorClass} border-transparent text-white shadow-md transform scale-100` 
                      : isActive
                        ? "bg-white border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.3)] transform scale-105"
                        : "bg-slate-50 border-slate-200 border-dashed text-slate-400"
                  }`}
                >
                  <span className={`text-xs font-bold uppercase mr-2 tracking-wider opacity-80 ${isFilled ? 'text-white' : 'text-slate-500'}`}>
                    {prompt.type}
                  </span>
                  <span className={`text-sm md:text-base font-medium ${isFilled ? 'text-white' : 'text-slate-700'}`}>
                    {isFilled ? prompt.correctPhrase : (isActive ? "..." : "")}
                  </span>
                  {isFilled && <CheckCircle className="ml-2 text-white opacity-80 shrink-0 w-4 h-4 md:w-5 md:h-5" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 p-4 pb-6 shadow-[0_-15px_30px_rgba(0,0,0,0.05)] z-50">
        <div className="max-w-3xl mx-auto flex flex-col items-center justify-center relative">
          {!isCompleted ? (
            <div className="flex flex-col items-center -mt-10">
              <button
                onMouseDown={toggleMic}
                onMouseUp={toggleMic}
                onTouchStart={toggleMic}
                onTouchEnd={toggleMic}
                className={`relative w-20 h-20 md:w-24 md:h-24 rounded-full flex items-center justify-center transition-all duration-300 border-4 border-white ${
                  isListening 
                    ? 'bg-rose-500 shadow-[0_0_30px_rgba(244,63,94,0.6)] scale-110' 
                    : 'bg-gradient-to-b from-indigo-500 to-indigo-600 shadow-xl hover:scale-105'
                }`}
              >
                {isListening && (
                  <div className="absolute inset-0 rounded-full border-4 border-rose-400 animate-ping opacity-75"></div>
                )}
                <Mic className="text-white w-8 h-8 md:w-10 md:h-10" />
              </button>
              <p className="mt-3 text-slate-600 font-medium bg-white px-4 py-1 rounded-full shadow-sm text-sm border border-slate-100">
                {isListening ? "Đang lắng nghe..." : "Nhấn giữ Micro và kể cho cô nghe"}
              </p>
            </div>
          ) : (
            <div className="animate-bounce bg-emerald-100 text-emerald-700 px-8 py-4 rounded-full font-bold flex items-center gap-3 shadow-sm border border-emerald-200">
              <Star className="fill-emerald-500 text-emerald-500 w-6 h-6" />
              Chúc mừng bé đã hoàn thành!
              <Star className="fill-emerald-500 text-emerald-500 w-6 h-6" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}