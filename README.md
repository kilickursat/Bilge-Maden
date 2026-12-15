# Maden Atlası

[**Tarayıcıda aç**](https://kilickursat.github.io/Bilge-Maden/) · [Model kartı](https://huggingface.co/TUSTResearcher/Maden-Atlasi) · [WebGPU paketi](https://huggingface.co/TUSTResearcher/Maden-Atlasi-WebGPU) · [Hugging Face Space](https://huggingface.co/spaces/TUSTResearcher/Maden-Atlasi) · [Model kurulum kılavuzu](https://kilickursat.github.io/Bilge-Maden/kilavuz.html) · [Bilge ile geliştirilmiştir](https://bilge.gov.tr/license)

**Maden Atlası**, Türkçe maden mühendisliği soruları için tarayıcıda çalışan bir uygulamadır. Bilge-9B-base üzerine eğitilen deneysel **Maden Atlası v1** dil modelini WebGPU ile cihazınızda çalıştırır. Sondaj, kaya mekaniği, cevher hazırlama ve açık ocak taşımacılığı için dört hesap örneği de içerir. Yerel hesaplar için model indirmeye gerek yoktur.

![Maden Atlası tarayıcı uygulaması](docs/paylasim.png)

## Nasıl kullanılır?

1. Bir örnek seçin. Verilen ölçüleri ve birimleri gözden geçirin.
2. Değerleri değiştirip mesajı gönderin. Ondalık sayılarda virgül kullanın.
3. Sonuçla birlikte formülü ve varsayımları inceleyin.

| Yerel hesap | Yöntem |
|---|---|
| Karot verimi | Alınan karot boyunun ilerlemeye oranı |
| Tek eksenli basınç dayanımı | Tepe yükünün numunenin ilk kesit alanına oranı |
| Bakır kazanımı | Kararlı iki ürünlü devrede konsantreye geçen bakırın beslemedeki bakıra oranı |
| Kamyon sayısı | Kesintisiz çalışmada hedefi karşılayan teorik en az araç sayısı |

## WebGPU ile Türkçe metin üretimi

**WebGPU modeli** menüsündeki **Hugging Face’ten indir ve aç** düğmesi iki dosyayı sabit sürümlerinden indirir: [OrkhonAI’nin Q4_K_M taban dosyası](https://huggingface.co/OrkhonAI/Orkhon-Bilge-9B-base-GGUF) (5,53 GB) ve [Maden Atlası v1 LoRA](https://huggingface.co/TUSTResearcher/Maden-Atlasi-WebGPU) (189 MB). Dosyalar tarayıcıda saklanır ve yarıda kalan indirme kaldığı yerden sürer. Uygulama dosyaların boyutunu ve özetlerini denetler. Bilge tokenleştiricisi [bilge.mjs](docs/bilge.mjs) içinde JavaScript ile çalışır. Model, eğitimdeki istem kalıbıyla ve token kimlikleriyle çağrılır. Taban model TÜBİTAK BİLGEM tarafından geliştirilmiştir. Kürşat Kılıç’ın yaptığı ince ayar bağımsız bir araştırma çalışmasıdır. Uygulama hangi bileşenin yanıt verdiğini gösterir.

Model yanıtı gösterilmeden önce sayısal olarak denetlenir. Yanıttaki eşitlikler birimleriyle yeniden hesaplanır. Dört hesap türünde sonuç sorudaki ölçülerden ayrıca bulunur: karot verimi, tek eksenli basınç dayanımı, iki ürünlü metal kazanımı ve kamyon sayısı. %100’ü aşan verim, kazanım, tenör veya RQD ile kayaç dayanımı olarak verilen 500 MPa üstü değerler de çelişki sayılır. Çelişki bulunursa model yanıtı gösterilmez; yerine “Sayısal kontrol” etiketli bir açıklama gelir. Denetim yalnız tanıdığı birimleri ve yazımları değerlendirir. İnç, HP gibi birimler, trigonometrik fonksiyonlar, aralıklar (150–250) veya oranlar (3:1) içeren eşitlikleri atlar. Bu nedenle hatalı bir yanıtı kaçırabilir, nadiren doğru bir yanıtı da gizleyebilir. Yalnız sayıların tutarlılığına bakar; açıklamanın doğru olduğunu garanti etmez.

**Deneysel durum** — Tam 9B taban model ve v1 LoRA, Intel UHD tümleşik GPU’lu ve 16 GB RAM’li bir dizüstü bilgisayarda Chrome WebGPU ile çalıştı. Tüm katmanlar GPU’ya aktarıldı. Yerel dosyadan yükleme 31 saniye sürdü. Yanıt hızı saniyede yaklaşık 1,4–2,6 token oldu. 28 soruluk karşılaştırmada taban model 1 soruya, v1 ise 19 soruya Türkçe yanıt verdi. Mühendislik doğruluğu bağımsız olarak doğrulanmadı. v1 bazı temel kavramlarda yanılıyor ve hesapları yarıda kesebiliyor. Saha kararı veya güvenlik onayı için kullanmayın.

Soru ve model dosyaları tarayıcıdan bir çıkarım servisine gönderilmez. Geçmiş sekme belleğinde tutulur. Her soru tek başına işlenir. Geri bildirim düğmesi e-posta taslağı açar ve konuşma metnini eklemez. Gizli saha verisi girmeyin.

## Yerel çalıştırma

Python 3 kurulu bir bilgisayarda depo kökünden `python -m http.server 8000 --bind 127.0.0.1 --directory docs` komutunu çalıştırın. Ardından [yerel sayfayı](http://127.0.0.1:8000/) açın. Derleme veya API anahtarı gerekmez.

Hesap ve sayısal kontrol testleri için Node.js 18 veya üstüyle depo kökünde `node --test tests/local.test.cjs tests/answer_check.test.cjs` komutunu çalıştırın.

## Lisanslar

Uygulama kodu deponun [Apache 2.0 lisansı](LICENSE) kapsamındadır. [wllama 4.0.0](https://github.com/ngxson/wllama) ve llama.cpp için [wllama bildirimi](docs/vendor/wllama-LICENSE.txt) ve [llama.cpp bildirimi](docs/vendor/llama.cpp-LICENSE.txt) geçerlidir. Modelin kullanım ve dağıtım koşulları [Bilge Community License](https://bilge.gov.tr/license) sayfasındadır. Bu bağımsız proje TÜBİTAK BİLGEM’in resmî bir ürünü değildir.
