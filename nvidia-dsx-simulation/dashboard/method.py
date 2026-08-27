from __future__ import annotations

import streamlit as st

from ui import section

def render_method() -> None:
    section("Metodologija", "Matematički model, odluke schedulera i ograničenja simulacije.")
    left, right = st.columns(2)
    with left:
        st.subheader("Model snage")
        st.latex(r"P_{cap}=P_{idle}+r(P_{max}-P_{idle})")
        st.latex(r"P_{DC}=PUE\left(N_{GPU}P_{idle}+\sum_j N_j u_j(P_{max}-P_{idle})r\right)")
        st.latex(r"P_{grid}=\max(0,P_{DC}-P_{renewable})")
        st.subheader("Cena energije")
        st.latex(r"C=\sum_t \frac{P_{grid,t}\Delta t}{1000}c_t")
        st.subheader("Ograničenje GPU snage i performanse")
        st.latex(r"f(r)=\max(0.1,1-\alpha(1-r)^2)")
    with right:
        st.subheader("Raspoređivač fleksibilnosti")
        st.markdown("Poslovi se rangiraju prema prioritetu, blizini roka, ceni energije i raspoloživosti obnovljivih izvora. Fleksibilni poslovi mogu da ostanu u redu ako je energetski signal nepovoljan i ako rok dozvoljava odlaganje.")
        st.markdown("Kod Full Flex režima kontroler može dodatno da smanji GPU power cap kada bi planirano izvršavanje prekoračilo ciljani peak ili mrežni limit. Power cap smanjuje trenutnu snagu, ali produžava potrebno vreme izvršavanja kroz faktor performansi.")
        st.subheader("Granice modela")
        st.markdown("Model ne predstavlja kopiju internog NVIDIA DSX Flex softvera. Simulira njegove javno opisane koncepte na nivou AI workload-a, energetskih signala i kontrole snage. Ne modeluju se termalna dinamika, UPS, baterijski sistemi, topologija rack-ova ni stvarni CUDA workload profili.")
        st.subheader("Reference koncepta")
        st.markdown("[NVIDIA DSX](https://docs.nvidia.com/dsx)  \n[DSX Exchange Architecture](https://docs.nvidia.com/dsx-exchange/architecture)  \n[NVIDIA NvGrid](https://docs.nvidia.com/datacenter/dps/versions/latest/guides/concepts/nvgrid/index.html)")
