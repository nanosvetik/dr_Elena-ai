"use client";

import { useState, useEffect, useRef } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VoiceAssistantControlBar,
  useTracks,
  useVoiceAssistant,
} from "@livekit/components-react";
import { Track, Room, RoomEvent } from "livekit-client";
import "@livekit/components-react";
import "@livekit/components-styles";
import { SimliClient } from "simli-client";

// Move SimliClient to component level or use a hook to avoid SSR issues

function SimliAvatar() {
  const [simliClient] = useState(() => (typeof window !== "undefined" ? new SimliClient() : null));
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { state } = useVoiceAssistant();
  const audioTracks = useTracks([Track.Source.Microphone]).filter((t) => t.participant.isAgent);

  // Добавляем предохранитель для React Strict Mode
  const isInitialized = useRef(false);

  useEffect(() => {
    // Проверяем, что элементы готовы и Simli еще не был запущен
    if (videoRef.current && audioRef.current && !isInitialized.current) {
      isInitialized.current = true; // Блокируем повторный запуск

      // .trim() удалит случайные пробелы и переносы строк из ключей
      const apiKey = (process.env.NEXT_PUBLIC_SIMLI_API_KEY || "").trim();
      const faceID = (process.env.NEXT_PUBLIC_SIMLI_FACE_ID || "").trim();

      if (!apiKey || !faceID) {
        console.error("КРИТИЧЕСКАЯ ОШИБКА: API ключ или Face ID пустые!");
        return;
      }

      const config = {
        apiKey: apiKey,
        faceID: faceID,
        handleAudioStream: (stream: any) => {
          if (audioRef.current) {
            audioRef.current.srcObject = stream;
            audioRef.current.play().catch(console.error);
          }
        },
        videoRef: videoRef,
        audioRef: audioRef,
      };

      try {
        simliClient?.Initialize(config);
        console.log("Simli Client Initialized успешно!");
      } catch (e) {
        console.error("Ошибка при инициализации Simli:", e);
      }
    }
  }, [simliClient]); // Убрали videoRef и audioRef из зависимостей, чтобы не вызывать перезапуск

  useEffect(() => {
    if (state === "connected") {
      // Даем небольшую фору для установки WebRTC соединения
      setTimeout(() => {
        try {
          simliClient?.start();
          console.log("Simli Client Started");
        } catch (e) {
          console.error("Ошибка при старте Simli:", e);
        }
      }, 500);
    }
  }, [state, simliClient]);

  useEffect(() => {
    if (audioTracks.length > 0 && audioTracks[0].track) {
      const mediaStreamTrack = audioTracks[0].track.mediaStreamTrack;
      console.log("Передаем аудио агента в Simli", mediaStreamTrack);
      try {
        simliClient?.listenToMediaStreamTrack(mediaStreamTrack);
      } catch (e) {
        console.error("Ошибка при передаче трека:", e);
      }
    }
  }, [audioTracks, simliClient]);

  return (
    <div className="relative w-full aspect-video rounded-3xl overflow-hidden bg-slate-900 shadow-2xl border-4 border-white">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full h-full object-cover"
      />
      <audio ref={audioRef} autoPlay />

      {state !== "connected" && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 animate-pulse">
          <span className="text-slate-400 font-medium">Ожидание подключения...</span>
        </div>
      )}
    </div>
  );
}

export default function DoctorElenaPage() {
  const [token, setToken] = useState("");
  const [connStatus, setConnStatus] = useState<"idle" | "connecting" | "connected" | "error">("idle");

  const serverUrl = (process.env.NEXT_PUBLIC_LIVEKIT_URL || "").trim();
  const simliKey = (process.env.NEXT_PUBLIC_SIMLI_API_KEY || "").trim();

  // Проверка на корректность URL
  const isValidUrl = serverUrl.startsWith("ws") && serverUrl !== "undefined" && serverUrl !== "null";

  const room = useRef<Room | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      room.current = new Room({
        adaptiveStream: true,
        dynacast: true,
      });
      room.current.on(RoomEvent.Connected, () => {
        console.log("LiveKit: Подключено");
        setConnStatus("connected");
      });
      room.current.on(RoomEvent.Disconnected, () => {
        console.log("LiveKit: Отключено");
        setConnStatus("idle");
        setToken("");
      });
    }
    return () => {
      room.current?.disconnect();
    };
  }, []);

  const connectToRoom = async () => {
    console.log("Запуск подключения...");
    setConnStatus("connecting");
    try {
      const res = await fetch("/api/token");
      const data = await res.json();
      console.log("Токен получен, подключаемся к:", serverUrl);
      setToken(data.token);
    } catch (e) {
      console.error("Ошибка при получении токена:", e);
      setConnStatus("error");
    }
  };

  const PageContent = () => (
    <div className="max-w-7xl mx-auto px-6 py-12 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
      {/* Left Column: Info & CTA */}
      <div className="flex flex-col space-y-8 text-center lg:text-left items-center lg:items-start">
        <div className="inline-flex items-center px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold tracking-wide uppercase">
          Специальное предложение
        </div>

        <h1 className="text-5xl lg:text-7xl font-bold tracking-tight text-slate-900 leading-tight">
          Умная стоматология <span className="text-blue-600 italic font-serif">Эстетика</span>
        </h1>

        <p className="text-xl lg:text-2xl text-slate-600 max-w-xl">
          Бесплатный осмотр врача-ортодонта + <span className="font-bold text-slate-800 underline decoration-blue-400">3D-томография в подарок</span>.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 w-full justify-center lg:justify-start">
          {connStatus === "idle" || connStatus === "error" ? (
            <button
              onClick={connectToRoom}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-5 px-10 rounded-full transition-all duration-300 transform hover:scale-105 shadow-xl hover:shadow-blue-200 text-lg flex items-center justify-center gap-2 group"
            >
              <span>{connStatus === "error" ? "Попробовать снова" : "Начать консультацию"}</span>
              <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          ) : connStatus === "connecting" ? (
            <div className="flex items-center gap-4 px-8 py-4 bg-slate-100 rounded-full text-slate-500 font-medium animate-pulse">
              <svg className="animate-spin h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Подключаем связь...</span>
            </div>
          ) : (
            <div className="w-full">
              <VoiceAssistantControlBar />
            </div>
          )}
        </div>

        <div className="flex items-center gap-6 pt-4 text-slate-400">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-sm">Доктор Елена онлайн</span>
          </div>
          <div className="h-4 w-px bg-slate-200"></div>
          <span className="text-sm">Бесплатно для всех гостей</span>
        </div>
      </div>

      {/* Right Column: Avatar Container */}
      <div className="relative group">
        <div className="absolute -inset-4 bg-blue-200/20 rounded-[40px] blur-2xl group-hover:bg-blue-300/30 transition-colors duration-500"></div>

        {token ? (
          <div className="relative z-10">
            <SimliAvatar />
            <RoomAudioRenderer />
          </div>
        ) : (
          <div className="relative z-10 w-full aspect-video rounded-3xl overflow-hidden bg-slate-200 flex items-center justify-center shadow-2xl border-4 border-white transition-all group-hover:border-blue-100">
            <div className="text-center">
              <div className="text-6xl mb-4 opacity-50">👩‍⚕️</div>
              <p className="text-slate-400 font-medium tracking-wide">Нажмите кнопку слева, чтобы включить ассистента</p>
            </div>
          </div>
        )}

        {/* Aesthetic glass highlight */}
        <div className="absolute top-4 right-4 z-20 px-3 py-1 bg-white/30 backdrop-blur-md rounded-full border border-white/50 text-[10px] font-bold text-white uppercase tracking-widest pointer-events-none">
          Live AI Interaction
        </div>
      </div>
    </div>
  );


  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-white font-sans text-slate-800 flex flex-col">
      {token && isValidUrl ? (
        <LiveKitRoom
          token={token}
          serverUrl={serverUrl}
          room={room.current || undefined}
          connect={true}
          audio={true}
          video={false}
          onDisconnected={() => setToken("")}
        >
          <PageContent />
        </LiveKitRoom>
      ) : (
        <>
          <PageContent />
          {token && !isValidUrl && (
            <div className="fixed bottom-4 left-4 bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded-lg text-sm z-50">
              Ошибка конфигурации: NEXT_PUBLIC_LIVEKIT_URL некорректен
            </div>
          )}
        </>
      )}

      <footer className="mt-auto py-8 text-center text-slate-400 text-sm">
        &copy; 2026 Стоматологическая клиника "Эстетика". Инновационные технологии в медицине.
      </footer>
    </main>
  );
}