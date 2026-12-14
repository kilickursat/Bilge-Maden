# Maden Atlası

[**Tarayıcıda aç**](https://kilickursat.github.io/Bilge-Maden/) · [Hugging Face Space](https://huggingface.co/spaces/TUSTResearcher/Maden-Atlasi) · [Model kurulum kılavuzu](https://kilickursat.github.io/Bilge-Maden/kilavuz.html) · [Bilge ile geliştirilmiştir](https://bilge.gov.tr/license)

**Maden Atlası**, Türkçe maden mühendisliği hesaplarını tarayıcıda adım adım gösteren bir uygulamadır. Sondaj, kaya mekaniği, cevher hazırlama ve açık ocak taşımacılığı için dört örnek içerir. Yerel hesaplar için hesap açmaya veya model indirmeye gerek yoktur.

![Maden Atlası tarayıcı uygulaması](docs/paylasim.png)

[Pilot sonuçlarını inceleyin](https://huggingface.co/spaces/TUSTResearcher/Maden-Atlasi). Taban model ile LoRA adaptörünün aynı 16 sorudaki ilk değerlendirmesini karşılaştırabilir, toplu gözlemleri CSV olarak indirebilir ve karot boyunun verime etkisini grafik üzerinde görebilirsiniz.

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

İsteğe bağlı model yükleyici, kullanıcının yetkili [Bilge-9B-base](https://huggingface.co/BILGEM-AI/Bilge-9B-base) kopyasından dönüştürdüğü tek parça GGUF dosyasını açar. Taban model TÜBİTAK BİLGEM tarafından geliştirilmiştir. Kürşat Kılıç’ın yaptığı ince ayar ayrı bir araştırma pilotudur. Bu depoda model ağırlıkları yoktur. Uygulama hangi bileşenin yanıt verdiğini gösterir.

**Deneysel durum** — Küçük bir Qwen3 deneme modeliyle Intel WebGPU üzerinde çıkarım çalıştırıldı. Tam 9B modelinin tarayıcıdaki hız, bellek ve doğruluk ölçümleri eksik. Pilotun sekiz genel yanıtı da tüm ölçütleri karşılayamadı. İki havalandırma yanıtında da dayanaksız sayı görüldü. Saha kararı veya güvenlik onayı için kullanmayın.

Soru ve model dosyaları tarayıcıdan bir çıkarım servisine gönderilmez. Geçmiş sekme belleğinde tutulur. Her soru tek başına işlenir. Geri bildirim düğmesi e-posta taslağı açar ve konuşma metnini eklemez. Gizli saha verisi girmeyin.

## Yerel çalıştırma

Python 3 kurulu bir bilgisayarda depo kökünden `python -m http.server 8000 --bind 127.0.0.1 --directory docs` komutunu çalıştırın. Ardından [yerel sayfayı](http://127.0.0.1:8000/) açın. Derleme veya API anahtarı gerekmez.

## Lisanslar

Uygulama kodu deponun [Apache 2.0 lisansı](LICENSE) kapsamındadır. [wllama 4.0.0](https://github.com/ngxson/wllama) ve llama.cpp için [wllama bildirimi](docs/vendor/wllama-LICENSE.txt) ve [llama.cpp bildirimi](docs/vendor/llama.cpp-LICENSE.txt) geçerlidir. Modelin kullanım ve dağıtım koşulları [Bilge Community License](https://bilge.gov.tr/license) sayfasındadır. Bu bağımsız proje TÜBİTAK BİLGEM’in resmî bir ürünü değildir.
